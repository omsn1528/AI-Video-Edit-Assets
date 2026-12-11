import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  WORKSPACE_ROOT,
  STYLES_DIR,
  RAW_DIR,
  OUTPUT_DIR,
  INCOMING_DIR,
  SHORTS_DIR,
  PROCESSED_DIR,
  resolveSafeMediaPath,
  toMediaUrl,
  probeMedia,
  cutVerticalShorts,
  masterAudio14Lufs,
  computeSyncOffset,
} from './server/mediaPipeline.js';

const PORT = Number(process.env.PORT || 3000);
const VIDEO_EXTS = new Set(['.mp4', '.mov', '.mkv', '.webm']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const AUDIO_EXTS = new Set(['.wav', '.mp3', '.aac', '.m4a']);

async function ensureDirs() {
  await Promise.all([
    fs.mkdir(RAW_DIR, { recursive: true }),
    fs.mkdir(OUTPUT_DIR, { recursive: true }),
    fs.mkdir(INCOMING_DIR, { recursive: true }),
    fs.mkdir(SHORTS_DIR, { recursive: true }),
    fs.mkdir(PROCESSED_DIR, { recursive: true }),
  ]);
}

async function safeReaddir(dir: string): Promise<string[]> {
  try {
    return (await fs.readdir(dir)).sort();
  } catch {
    return [];
  }
}

async function listMediaEntries(dir: string, allowedExts: Set<string>, category: string) {
  const names = await safeReaddir(dir);
  const items = [];
  for (const name of names) {
    if (name.startsWith('.')) continue;
    const abs = path.join(dir, name);
    try {
      const stat = await fs.stat(abs);
      if (!stat.isFile()) continue;
      const ext = path.extname(name).toLowerCase();
      if (!allowedExts.has(ext)) continue;
      items.push({
        name,
        category,
        relPath: path.relative(WORKSPACE_ROOT, abs),
        url: toMediaUrl(abs),
        sizeMb: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
        modifiedAt: stat.mtime.toISOString(),
      });
    } catch {
      // skip unreadable files
    }
  }
  return items;
}

const uploadStorage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    await fs.mkdir(INCOMING_DIR, { recursive: true });
    cb(null, INCOMING_DIR);
  },
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^A-Za-z0-9._-]+/g, '_');
    cb(null, safeName);
  },
});

const upload = multer({
  storage: uploadStorage,
  limits: { fileSize: 250 * 1024 * 1024 },
});

async function startServer() {
  await ensureDirs();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Serve curated media assets and rendered outputs with byte-range seeking
  app.use('/media/styles', express.static(STYLES_DIR));
  app.use('/media/raw', express.static(RAW_DIR));
  app.use('/media/output', express.static(OUTPUT_DIR));
  app.use('/media/incoming', express.static(INCOMING_DIR));
  app.use('/media/shorts', express.static(SHORTS_DIR));
  app.use('/media/processed', express.static(PROCESSED_DIR));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, runtime: 'node', ffmpeg: true });
  });

  // Discover surviving style assets, SFX, B-rolls, motion examples, and design recipes
  app.get('/api/assets', async (_req, res) => {
    try {
      const recipesRaw = await fs.readFile(path.join(STYLES_DIR, '_design_recipes.json'), 'utf-8');
      const recipes = JSON.parse(recipesRaw);

      const stills16x9 = await safeReaddir(path.join(STYLES_DIR, '16x9_widescreen'));
      const stills9x16 = await safeReaddir(path.join(STYLES_DIR, '9x16_vertical'));
      const motionFiles = await safeReaddir(path.join(STYLES_DIR, 'motion_examples_mp4'));
      const sfxFiles = await safeReaddir(path.join(STYLES_DIR, 'sound_effects'));
      const brollFiles = await safeReaddir(path.join(STYLES_DIR, 'B rolls'));

      const directions = Object.entries(recipes.directions || {}).map(([id, info]) => {
        const prefix = `${id}__`;
        const widescreen = stills16x9
          .filter((f) => f.startsWith(prefix) && IMAGE_EXTS.has(path.extname(f).toLowerCase()))
          .map((f) => ({
            name: f,
            url: toMediaUrl(path.join(STYLES_DIR, '16x9_widescreen', f)),
          }));
        const vertical = stills9x16
          .filter((f) => f.startsWith(prefix) && IMAGE_EXTS.has(path.extname(f).toLowerCase()))
          .map((f) => ({
            name: f,
            url: toMediaUrl(path.join(STYLES_DIR, '9x16_vertical', f)),
          }));
        return {
          id,
          ...(info as Record<string, unknown>),
          survivingCount: widescreen.length + vertical.length,
          stills16x9: widescreen,
          stills9x16: vertical,
        };
      });

      const examplesMap: Record<string, string> = recipes.motion_choreography?.examples_map || {};
      const motionIds = Array.from(
        new Set(
          motionFiles
            .filter((f) => f.endsWith('.mp4'))
            .map((f) => f.replace(/_(16x9|9x16)\.mp4$/, '')),
        ),
      ).sort();

      const motionExamples = motionIds.map((id) => {
        const file16x9 = `${id}_16x9.mp4`;
        const file9x16 = `${id}_9x16.mp4`;
        return {
          id,
          description: examplesMap[id] || id,
          url16x9: motionFiles.includes(file16x9)
            ? toMediaUrl(path.join(STYLES_DIR, 'motion_examples_mp4', file16x9))
            : null,
          url9x16: motionFiles.includes(file9x16)
            ? toMediaUrl(path.join(STYLES_DIR, 'motion_examples_mp4', file9x16))
            : null,
        };
      });

      const soundEffects = sfxFiles
        .filter((f) => AUDIO_EXTS.has(path.extname(f).toLowerCase()))
        .map((f) => {
          const [catPart] = f.split('__');
          return {
            name: f,
            category: catPart || 'other',
            url: toMediaUrl(path.join(STYLES_DIR, 'sound_effects', f)),
          };
        });

      const bRolls = brollFiles
        .filter((f) => VIDEO_EXTS.has(path.extname(f).toLowerCase()))
        .map((f) => ({
          name: f,
          relPath: `Styles folder used in the video/B rolls/${f}`,
          url: toMediaUrl(path.join(STYLES_DIR, 'B rolls', f)),
        }));

      res.json({
        hardVisualProhibitions: recipes.hard_visual_prohibitions || [],
        aspectRatios: recipes.aspect_ratios || {},
        motionChoreography: recipes.motion_choreography || {},
        directions,
        motionExamples,
        soundEffects,
        bRolls,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // List workspace media files & rendered shorts manifests
  app.get('/api/workspace-media', async (_req, res) => {
    try {
      const [rawVideos, incomingVideos, outputVideos, bRollVideos] = await Promise.all([
        listMediaEntries(RAW_DIR, VIDEO_EXTS, 'raw'),
        listMediaEntries(INCOMING_DIR, new Set([...VIDEO_EXTS, ...AUDIO_EXTS]), 'incoming'),
        listMediaEntries(OUTPUT_DIR, VIDEO_EXTS, 'output'),
        listMediaEntries(path.join(STYLES_DIR, 'B rolls'), VIDEO_EXTS, 'broll'),
      ]);

      // Load any rendered shorts manifests in vps_folder/shorts/*/manifest.json
      const shortDirs = await safeReaddir(SHORTS_DIR);
      const renderedShorts = [];
      for (const dirName of shortDirs) {
        if (dirName.startsWith('.')) continue;
        const manifestPath = path.join(SHORTS_DIR, dirName, 'manifest.json');
        try {
          const rawJson = await fs.readFile(manifestPath, 'utf-8');
          renderedShorts.push(JSON.parse(rawJson));
        } catch {
          // ignore dirs without manifest.json
        }
      }

      res.json({
        mediaFiles: [...rawVideos, ...incomingVideos, ...bRollVideos, ...outputVideos],
        renderedShorts,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Upload custom video/audio into vps_folder/incoming/
  app.post('/api/media/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No media file uploaded.' });
    }
    const absPath = req.file.path;
    return res.json({
      name: req.file.filename,
      category: 'incoming',
      relPath: path.relative(WORKSPACE_ROOT, absPath),
      url: toMediaUrl(absPath),
      sizeMb: Math.round((req.file.size / (1024 * 1024)) * 100) / 100,
    });
  });

  // FFprobe inspection
  app.post('/api/pipeline/probe', async (req, res) => {
    try {
      const { filePath } = req.body as { filePath?: string };
      if (!filePath) return res.status(400).json({ error: 'filePath is required' });
      const absPath = resolveSafeMediaPath(filePath);
      const result = await probeMedia(absPath);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  // 9:16 Vertical Shorts Cutter (silencedetect or custom timestamp ranges)
  app.post('/api/pipeline/cut-shorts', async (req, res) => {
    try {
      const { filePath, clipsArg, maxClips, clipLen, preset } = req.body as {
        filePath?: string;
        clipsArg?: string;
        maxClips?: number;
        clipLen?: number;
        preset?: string;
      };
      if (!filePath) return res.status(400).json({ error: 'filePath is required' });
      const absPath = resolveSafeMediaPath(filePath);
      const manifest = await cutVerticalShorts({
        sourcePath: absPath,
        clipsArg,
        maxClips,
        clipLen,
        preset,
      });
      res.json(manifest);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Two-pass -14.0 LUFS Mastering
  app.post('/api/pipeline/master', async (req, res) => {
    try {
      const { filePath } = req.body as { filePath?: string };
      if (!filePath) return res.status(400).json({ error: 'filePath is required' });
      const absPath = resolveSafeMediaPath(filePath);
      const result = await masterAudio14Lufs(absPath);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // 16kHz FFT envelope A/V sync offset detection
  app.post('/api/pipeline/sync', async (req, res) => {
    try {
      const { videoPath, audioPath } = req.body as { videoPath?: string; audioPath?: string };
      if (!videoPath || !audioPath) {
        return res.status(400).json({ error: 'videoPath and audioPath are required' });
      }
      const absVideo = resolveSafeMediaPath(videoPath);
      const absAudio = resolveSafeMediaPath(audioPath);
      const result = await computeSyncOffset(absVideo, absAudio);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Stubbed Whisper transcription (requires local CTranslate2 faster-whisper weights)
  app.post('/api/pipeline/transcribe', (_req, res) => {
    res.status(501).json({
      error: 'Not yet migrated: faster-whisper local CPU model weights are not bundled in the Node.js runtime.',
      alternative: 'Use FFmpeg silence-onset detection in the Shorts Cutter or edit Beat Tables directly.',
    });
  });

  // Beat tables (list, read, save)
  app.get('/api/beat-tables', async (_req, res) => {
    try {
      const files = (await safeReaddir(OUTPUT_DIR)).filter((f) => f.endsWith('.md'));
      const tables = await Promise.all(
        files.map(async (fileName) => {
          const content = await fs.readFile(path.join(OUTPUT_DIR, fileName), 'utf-8');
          return { fileName, content };
        }),
      );
      res.json({ tables });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.put('/api/beat-tables/:fileName', async (req, res) => {
    try {
      const safeFile = path.basename(req.params.fileName);
      if (!safeFile.endsWith('.md')) {
        return res.status(400).json({ error: 'Beat table filename must end with .md' });
      }
      const { content } = req.body as { content?: string };
      if (typeof content !== 'string') {
        return res.status(400).json({ error: 'content string is required' });
      }
      await fs.writeFile(path.join(OUTPUT_DIR, safeFile), content, 'utf-8');
      res.json({ ok: true, fileName: safeFile });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // Playbook & prompt docs
  app.get('/api/docs', async (_req, res) => {
    const docSpecs = [
      { id: 'playbook', title: 'AI Editor Playbook', path: path.join(WORKSPACE_ROOT, 'AI_EDITOR_PLAYBOOK.md') },
      {
        id: 'style_guide',
        title: 'Light Theme Style Guide',
        path: path.join(STYLES_DIR, 'README_FOR_AI_EDITOR.md'),
      },
      {
        id: 'timeline_prompt',
        title: 'Timeline Edit Prompt',
        path: path.join(WORKSPACE_ROOT, 'timeline_edit_prompt.txt'),
      },
      {
        id: 'long_prompt',
        title: '16:9 YouTube Long-Form Prompt',
        path: path.join(WORKSPACE_ROOT, 'cwh_style_videos_long_prompt.txt'),
      },
    ];
    const docs = await Promise.all(
      docSpecs.map(async (d) => {
        try {
          const content = await fs.readFile(d.path, 'utf-8');
          return { id: d.id, title: d.title, fileName: path.basename(d.path), content };
        } catch {
          return { id: d.id, title: d.title, fileName: path.basename(d.path), content: '' };
        }
      }),
    );
    res.json({ docs });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AI Video Edit Studio] listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
