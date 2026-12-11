import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const WORKSPACE_ROOT = process.cwd();
export const STYLES_DIR = path.join(WORKSPACE_ROOT, 'Styles folder used in the video');
export const RAW_DIR = path.join(WORKSPACE_ROOT, 'raw');
export const OUTPUT_DIR = path.join(WORKSPACE_ROOT, 'output');
export const VPS_DIR = path.join(WORKSPACE_ROOT, 'vps_folder');
export const INCOMING_DIR = path.join(VPS_DIR, 'incoming');
export const SHORTS_DIR = path.join(VPS_DIR, 'shorts');
export const PROCESSED_DIR = path.join(VPS_DIR, 'processed');

export interface ProbeResult {
  file: string;
  duration: number;
  sizeBytes: number;
  bitRate: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string | null;
  audioCodec: string | null;
  hasAudio: boolean;
  sampleRate: number | null;
  channels: number | null;
  raw: unknown;
}

export interface ShortClipSpec {
  startSec: number;
  endSec: number;
}

export interface RenderedShortInfo {
  index: number;
  fileName: string;
  url: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  resolution: string;
  sizeMb: number;
}

export interface ShortsManifest {
  sourceFile: string;
  sourceDurationSec: number;
  sourceResolution: string;
  renderedAt: string;
  renderElapsedSec: number;
  mode: 'auto' | 'custom';
  speechOnsetsSec: number[];
  shorts: RenderedShortInfo[];
}

export interface LoudnessResult {
  sourceFile: string;
  outputFileName: string;
  outputUrl: string;
  measuredI: string;
  measuredTp: string;
  measuredLra: string;
  measuredThresh: string;
  targetOffset: string;
  elapsedSec: number;
}

export interface SyncOffsetResult {
  videoFile: string;
  audioFile: string;
  offsetSec: number;
  videoEnvelopeDurationSec: number;
  audioEnvelopeDurationSec: number;
  interpretation: string;
}

export function resolveSafeMediaPath(relativeOrNamedPath: string): string {
  const cleaned = relativeOrNamedPath.replace(/^\/+/, '');
  const resolved = path.resolve(WORKSPACE_ROOT, cleaned);
  const allowedRoots = [
    RAW_DIR,
    OUTPUT_DIR,
    STYLES_DIR,
    INCOMING_DIR,
    SHORTS_DIR,
    PROCESSED_DIR,
  ];
  const isAllowed = allowedRoots.some(
    (root) => resolved === root || resolved.startsWith(root + path.sep),
  );
  if (!isAllowed) {
    throw new Error(`Access denied for path outside media directories: ${relativeOrNamedPath}`);
  }
  return resolved;
}

export function toMediaUrl(absPath: string): string {
  if (absPath.startsWith(STYLES_DIR + path.sep)) {
    const rel = path.relative(STYLES_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/styles/${rel}`;
  }
  if (absPath.startsWith(RAW_DIR + path.sep)) {
    const rel = path.relative(RAW_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/raw/${rel}`;
  }
  if (absPath.startsWith(OUTPUT_DIR + path.sep)) {
    const rel = path.relative(OUTPUT_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/output/${rel}`;
  }
  if (absPath.startsWith(INCOMING_DIR + path.sep)) {
    const rel = path.relative(INCOMING_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/incoming/${rel}`;
  }
  if (absPath.startsWith(SHORTS_DIR + path.sep)) {
    const rel = path.relative(SHORTS_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/shorts/${rel}`;
  }
  if (absPath.startsWith(PROCESSED_DIR + path.sep)) {
    const rel = path.relative(PROCESSED_DIR, absPath).split(path.sep).map(encodeURIComponent).join('/');
    return `/media/processed/${rel}`;
  }
  return '';
}

function parseFrameRate(rateStr?: string): number {
  if (!rateStr) return 0;
  const parts = rateStr.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    return den > 0 ? Math.round((num / den) * 100) / 100 : 0;
  }
  return Number(rateStr) || 0;
}

export async function probeMedia(absPath: string): Promise<ProbeResult> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,sample_rate,channels',
    '-of',
    'json',
    absPath,
  ]);
  const parsed = JSON.parse(stdout);
  const format = parsed.format || {};
  const streams: Array<Record<string, unknown>> = parsed.streams || [];
  const videoStream = streams.find((s) => s.codec_type === 'video');
  const audioStream = streams.find((s) => s.codec_type === 'audio');

  return {
    file: path.relative(WORKSPACE_ROOT, absPath),
    duration: Number(format.duration || 0),
    sizeBytes: Number(format.size || 0),
    bitRate: Number(format.bit_rate || 0),
    width: Number(videoStream?.width || 0),
    height: Number(videoStream?.height || 0),
    fps: parseFrameRate(videoStream?.r_frame_rate as string | undefined),
    videoCodec: (videoStream?.codec_name as string) || null,
    audioCodec: (audioStream?.codec_name as string) || null,
    hasAudio: Boolean(audioStream),
    sampleRate: audioStream?.sample_rate ? Number(audioStream.sample_rate) : null,
    channels: audioStream?.channels ? Number(audioStream.channels) : null,
    raw: parsed,
  };
}

export async function detectSpeechStarts(absPath: string, duration: number): Promise<number[]> {
  try {
    const { stderr } = await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-i',
        absPath,
        '-af',
        'silencedetect=noise=-30dB:d=0.7',
        '-f',
        'null',
        '-',
      ],
      { maxBuffer: 10 * 1024 * 1024 },
    );
    const starts: number[] = [];
    const regex = /silence_end:\s*([0-9.]+)/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(stderr || '')) !== null) {
      const t = Number(match[1]);
      if (t >= 0 && t < Math.max(0, duration - 5)) {
        starts.push(Math.round(t * 100) / 100);
      }
    }
    return starts;
  } catch {
    return [];
  }
}

export function chooseAutoClips(
  duration: number,
  speechStarts: number[],
  maxClips = 3,
  clipLen = 30,
): ShortClipSpec[] {
  if (duration <= 5) {
    return [{ startSec: 0, endSec: Math.max(1, Math.round(duration * 100) / 100) }];
  }

  const divisor = Math.max(1, Math.min(maxClips, Math.floor(duration / 8) || 1));
  const effectiveLen = Math.min(clipLen, Math.max(5, duration / divisor));

  if (duration < clipLen * 1.3) {
    const count = Math.min(maxClips, Math.max(1, Math.floor(duration / Math.max(6, effectiveLen))));
    if (count <= 1) {
      return [{ startSec: 0, endSec: Math.round(Math.min(duration, clipLen) * 100) / 100 }];
    }
  }

  const numClips = Math.min(maxClips, Math.max(1, Math.floor(duration / effectiveLen)));
  const usableStart = Math.min(5, duration * 0.05);
  const usableEnd = Math.max(usableStart + effectiveLen, duration - effectiveLen);

  const anchors: number[] = [];
  if (numClips === 1) {
    anchors.push(usableStart);
  } else {
    const step = (usableEnd - usableStart) / (numClips - 1);
    for (let i = 0; i < numClips; i++) {
      anchors.push(usableStart + i * step);
    }
  }

  const clips: ShortClipSpec[] = [];
  for (const anchor of anchors) {
    let bestStart = anchor;
    for (const s of speechStarts) {
      if (Math.abs(s - anchor) <= 8 && s + effectiveLen <= duration) {
        bestStart = s;
        break;
      }
    }
    if (clips.length > 0 && bestStart < clips[clips.length - 1].endSec + 0.5) {
      bestStart = clips[clips.length - 1].endSec + 0.5;
    }
    const endSec = Math.min(duration, bestStart + effectiveLen);
    if (endSec - bestStart >= 3.5) {
      clips.push({
        startSec: Math.round(bestStart * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
      });
    }
  }

  return clips.length > 0
    ? clips
    : [{ startSec: 0, endSec: Math.round(Math.min(duration, clipLen) * 100) / 100 }];
}

export function parseClipsArg(clipsStr: string, duration: number): ShortClipSpec[] {
  const clips: ShortClipSpec[] = [];
  for (const rawPart of clipsStr.split(',')) {
    const part = rawPart.trim();
    if (!part || !part.includes('-')) continue;
    const [sStr, eStr] = part.split('-', 2);
    const startSec = Math.max(0, Number(sStr.trim()));
    const endSec = Math.min(duration, Number(eStr.trim()));
    if (!Number.isNaN(startSec) && !Number.isNaN(endSec) && endSec > startSec + 1) {
      clips.push({
        startSec: Math.round(startSec * 100) / 100,
        endSec: Math.round(endSec * 100) / 100,
      });
    }
  }
  return clips;
}

export async function cutVerticalShorts(params: {
  sourcePath: string;
  clipsArg?: string;
  maxClips?: number;
  clipLen?: number;
  preset?: string;
}): Promise<ShortsManifest> {
  const t0 = Date.now();
  const meta = await probeMedia(params.sourcePath);
  const duration = meta.duration;
  const maxClips = Math.max(1, Math.min(6, params.maxClips ?? 3));
  const clipLen = Math.max(5, Math.min(60, params.clipLen ?? 20));
  const preset = params.preset || 'veryfast';

  const speechOnsets = meta.hasAudio ? await detectSpeechStarts(params.sourcePath, duration) : [];
  const customClips = params.clipsArg ? parseClipsArg(params.clipsArg, duration) : [];
  const clips =
    customClips.length > 0
      ? customClips
      : chooseAutoClips(duration, speechOnsets, maxClips, clipLen);

  const baseName = path.basename(params.sourcePath, path.extname(params.sourcePath));
  const safeStem = baseName.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'video';
  const outDir = path.join(SHORTS_DIR, safeStem);
  await fs.mkdir(outDir, { recursive: true });

  const outputs: RenderedShortInfo[] = [];
  const vf = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1';

  for (let i = 0; i < clips.length; i++) {
    const idx = i + 1;
    const { startSec, endSec } = clips[i];
    const clipDuration = Math.max(1, Math.round((endSec - startSec) * 100) / 100);
    const outFileName = `${safeStem}_short_${String(idx).padStart(2, '0')}.mp4`;
    const outPath = path.join(outDir, outFileName);

    const args = [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      String(startSec),
      '-i',
      params.sourcePath,
      '-t',
      String(clipDuration),
      '-vf',
      vf,
      '-c:v',
      'libx264',
      '-preset',
      preset,
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
    ];
    if (meta.hasAudio) {
      args.push('-c:a', 'aac', '-b:a', '128k');
    } else {
      args.push('-an');
    }
    args.push('-movflags', '+faststart', outPath);

    await execFileAsync('ffmpeg', args, { maxBuffer: 10 * 1024 * 1024 });
    const stat = await fs.stat(outPath);

    outputs.push({
      index: idx,
      fileName: outFileName,
      url: toMediaUrl(outPath),
      startSec,
      endSec,
      durationSec: clipDuration,
      resolution: '1080x1920',
      sizeMb: Math.round((stat.size / (1024 * 1024)) * 100) / 100,
    });
  }

  const elapsedSec = Math.round(((Date.now() - t0) / 1000) * 100) / 100;
  const manifest: ShortsManifest = {
    sourceFile: path.basename(params.sourcePath),
    sourceDurationSec: Math.round(duration * 100) / 100,
    sourceResolution: `${meta.width}x${meta.height}`,
    renderedAt: new Date().toISOString(),
    renderElapsedSec: elapsedSec,
    mode: customClips.length > 0 ? 'custom' : 'auto',
    speechOnsetsSec: speechOnsets,
    shorts: outputs,
  };

  await fs.writeFile(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  return manifest;
}

export async function masterAudio14Lufs(sourcePath: string): Promise<LoudnessResult> {
  const t0 = Date.now();
  const meta = await probeMedia(sourcePath);
  if (!meta.hasAudio) {
    throw new Error('Selected media file has no audio track to master.');
  }

  const measureRes = await execFileAsync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      sourcePath,
      '-af',
      'loudnorm=I=-14.0:TP=-1.0:LRA=11:print_format=json',
      '-f',
      'null',
      '-',
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );

  const match = (measureRes.stderr || '').match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!match) {
    throw new Error('FFmpeg loudnorm measurement failed to emit JSON statistics.');
  }
  const stats = JSON.parse(match[0]);

  const baseName = path.basename(sourcePath, path.extname(sourcePath));
  const safeStem = baseName.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'audio';
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const outputFileName = `${safeStem}_mastered_14lufs.mp4`;
  const outputPath = path.join(OUTPUT_DIR, outputFileName);

  const af = [
    'loudnorm=I=-14.0:TP=-1.0:LRA=11',
    `measured_I=${stats.input_i}`,
    `measured_TP=${stats.input_tp}`,
    `measured_LRA=${stats.input_lra}`,
    `measured_thresh=${stats.input_thresh}`,
    `offset=${stats.target_offset}`,
    'linear=true',
  ].join(':');

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      sourcePath,
      '-c:v',
      'copy',
      '-af',
      af,
      '-c:a',
      'aac',
      '-b:a',
      '320k',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );

  return {
    sourceFile: path.basename(sourcePath),
    outputFileName,
    outputUrl: toMediaUrl(outputPath),
    measuredI: String(stats.input_i),
    measuredTp: String(stats.input_tp),
    measuredLra: String(stats.input_lra),
    measuredThresh: String(stats.input_thresh),
    targetOffset: String(stats.target_offset),
    elapsedSec: Math.round(((Date.now() - t0) / 1000) * 100) / 100,
  };
}

function fftInPlace(re: Float64Array, im: Float64Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((2 * Math.PI) / len) * (inverse ? 1 : -1);
    const wlenRe = Math.cos(ang);
    const wlenIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      const half = len >> 1;
      for (let j = 0; j < half; j++) {
        const uRe = re[i + j];
        const uIm = im[i + j];
        const vRe = re[i + j + half] * wRe - im[i + j + half] * wIm;
        const vIm = re[i + j + half] * wIm + im[i + j + half] * wRe;
        re[i + j] = uRe + vRe;
        im[i + j] = uIm + vIm;
        re[i + j + half] = uRe - vRe;
        im[i + j + half] = uIm - vIm;
        const nextWRe = wRe * wlenRe - wIm * wlenIm;
        wIm = wRe * wlenIm + wIm * wlenRe;
        wRe = nextWRe;
      }
    }
  }

  if (inverse) {
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

async function extractEnvelope200Hz(mediaPath: string, tmpWav: string): Promise<Float64Array> {
  await execFileAsync('ffmpeg', [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    mediaPath,
    '-vn',
    '-ac',
    '1',
    '-ar',
    '16000',
    '-acodec',
    'pcm_s16le',
    '-f',
    'wav',
    tmpWav,
  ]);
  const buf = await fs.readFile(tmpWav);
  // Standard 44-byte WAV header or scan for 'data' chunk
  let dataOffset = 12;
  let dataSize = buf.length - 44;
  while (dataOffset + 8 < buf.length) {
    const chunkId = buf.toString('ascii', dataOffset, dataOffset + 4);
    const chunkSize = buf.readUInt32LE(dataOffset + 4);
    if (chunkId === 'data') {
      dataOffset += 8;
      dataSize = Math.min(chunkSize, buf.length - dataOffset);
      break;
    }
    dataOffset += 8 + chunkSize;
  }

  const totalSamples = Math.floor(dataSize / 2);
  const step = 80; // 16000Hz / 80 = 200Hz envelope
  const envLen = Math.floor(totalSamples / step);
  const env = new Float64Array(envLen);

  let mean = 0;
  for (let i = 0; i < envLen; i++) {
    let sum = 0;
    const base = dataOffset + i * step * 2;
    for (let j = 0; j < step; j++) {
      const sample = buf.readInt16LE(base + j * 2) / 32768;
      sum += Math.abs(sample);
    }
    const val = sum / step;
    env[i] = val;
    mean += val;
  }
  if (envLen > 0) {
    mean /= envLen;
    for (let i = 0; i < envLen; i++) {
      env[i] -= mean;
    }
  }
  return env;
}

export async function computeSyncOffset(videoPath: string, audioPath: string): Promise<SyncOffsetResult> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'av-sync-'));
  try {
    const vWav = path.join(tmpDir, 'v.wav');
    const aWav = path.join(tmpDir, 'a.wav');
    const [vEnv, aEnv] = await Promise.all([
      extractEnvelope200Hz(videoPath, vWav),
      extractEnvelope200Hz(audioPath, aWav),
    ]);

    if (vEnv.length === 0 || aEnv.length === 0) {
      throw new Error('Could not extract valid audio envelopes from one or both media files.');
    }

    // FFT convolution of vEnv with reversed aEnv (identical to scipy.signal.fftconvolve(v_env, a_env[::-1], mode="full"))
    const fullLen = vEnv.length + aEnv.length - 1;
    let fftSize = 1;
    while (fftSize < fullLen) fftSize <<= 1;

    const vRe = new Float64Array(fftSize);
    const vIm = new Float64Array(fftSize);
    const aRe = new Float64Array(fftSize);
    const aIm = new Float64Array(fftSize);

    vRe.set(vEnv);
    for (let i = 0; i < aEnv.length; i++) {
      aRe[i] = aEnv[aEnv.length - 1 - i];
    }

    fftInPlace(vRe, vIm, false);
    fftInPlace(aRe, aIm, false);

    const cRe = new Float64Array(fftSize);
    const cIm = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      cRe[i] = vRe[i] * aRe[i] - vIm[i] * aIm[i];
      cIm[i] = vRe[i] * aIm[i] + vIm[i] * aRe[i];
    }

    fftInPlace(cRe, cIm, true);

    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < fullLen; i++) {
      if (cRe[i] > bestVal) {
        bestVal = cRe[i];
        bestIdx = i;
      }
    }

    const lagIdx = bestIdx - (aEnv.length - 1);
    const offsetSec = Math.round(lagIdx * (80 / 16000) * 10000) / 10000;

    let interpretation = 'Tracks are tightly aligned.';
    if (offsetSec > 0.02) {
      interpretation = `Audio starts ${offsetSec}s after video.`;
    } else if (offsetSec < -0.02) {
      interpretation = `Audio starts ${Math.abs(offsetSec)}s before video.`;
    }

    return {
      videoFile: path.basename(videoPath),
      audioFile: path.basename(audioPath),
      offsetSec,
      videoEnvelopeDurationSec: Math.round((vEnv.length / 200) * 100) / 100,
      audioEnvelopeDurationSec: Math.round((aEnv.length / 200) * 100) / 100,
      interpretation,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
}
