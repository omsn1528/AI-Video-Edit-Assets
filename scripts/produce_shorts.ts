import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const execFileAsync = promisify(execFile);

const ROOT = process.cwd();
const RAW_VIDEO = path.join(ROOT, 'raw', 'Planning The Ultimate Military Strike Operation.mp4');
const SFX_DIR = path.join(ROOT, 'Styles folder used in the video', 'sound_effects');
const OUTPUT_DIR = path.join(ROOT, 'output');
const TMP_DIR = '/tmp/yt_shorts_render';

const WIDTH = 1080;
const TOP_H = 460;
const FPS = 30;
const TOTAL_DURATION = 25.6;
const TOTAL_FRAMES = Math.round(TOTAL_DURATION * FPS);

// Easing functions from _design_recipes.json (never linear)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number) => {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
};
const easeOutExpo = (t: number) => {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
};
const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const springSnappy = (t: number) => {
  const x = clamp01(t);
  return 1 - Math.exp(-6.5 * x) * Math.cos(9.5 * x);
};

function renderEditorialGrid(): string {
  const lines: string[] = [];
  for (let x = 64; x < WIDTH; x += 64) {
    lines.push(`<line x1="${x}" y1="0" x2="${x}" y2="${TOP_H}" stroke="#1C1917" stroke-opacity="0.06" stroke-width="1"/>`);
  }
  for (let y = 64; y < TOP_H; y += 64) {
    lines.push(`<line x1="0" y1="${y}" x2="${WIDTH}" y2="${y}" stroke="#1C1917" stroke-opacity="0.06" stroke-width="1"/>`);
  }
  return lines.join('');
}

const GRID_SVG = renderEditorialGrid();

function renderTopStageSvg(t: number): string {
  // Subtle continuous camera breathing & transition flash opacity
  const cuts = [3.77, 7.8, 11.1, 17.5, 22.8];
  let flashOpacity = 0;
  for (const c of cuts) {
    const dt = t - c;
    if (dt >= 0 && dt < 0.22) {
      flashOpacity = Math.max(flashOpacity, (1 - dt / 0.22) * 0.45);
    }
  }

  let sceneContent = '';

  if (t < 3.77) {
    // BEAT 1 (0.00 - 3.77s): Radar & Blackout Telemetry CGI
    const p = easeOutCubic(t / 0.65);
    const sweepAngle = (t * 145) % 360;
    const rad = (sweepAngle * Math.PI) / 180;
    const sweepX = 240 + Math.cos(rad) * 145;
    const sweepY = 232 + Math.sin(rad) * 145;
    const pulse1 = Math.max(0, Math.sin((t - 0.5) * 4.5));
    const pulse2 = Math.max(0, Math.sin((t - 1.4) * 4.5));
    const titleX = 450 + (1 - p) * 32;

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#FBF8F3"/>
      ${GRID_SVG}
      <!-- Sweeping Tactical Radar -->
      <g opacity="${p.toFixed(3)}">
        <circle cx="240" cy="232" r="148" fill="#FFFDF9" stroke="#1C1917" stroke-opacity="0.16" stroke-width="2"/>
        <circle cx="240" cy="232" r="105" fill="none" stroke="#1C1917" stroke-opacity="0.12" stroke-width="1.5" stroke-dasharray="6 6"/>
        <circle cx="240" cy="232" r="58" fill="none" stroke="#1C1917" stroke-opacity="0.12" stroke-width="1.5"/>
        <line x1="92" y1="232" x2="388" y2="232" stroke="#1C1917" stroke-opacity="0.1" stroke-width="1"/>
        <line x1="240" y1="84" x2="240" y2="380" stroke="#1C1917" stroke-opacity="0.1" stroke-width="1"/>
        <line x1="240" y1="232" x2="${sweepX.toFixed(1)}" y2="${sweepY.toFixed(1)}" stroke="#D94E28" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="240" cy="232" r="6" fill="#D94E28"/>
        <!-- Target Blips -->
        <circle cx="295" cy="172" r="${(7 + pulse1 * 12).toFixed(1)}" fill="#D94E28" fill-opacity="${(0.28 * pulse1).toFixed(2)}"/>
        <circle cx="295" cy="172" r="5.5" fill="#D94E28"/>
        <circle cx="176" cy="278" r="${(7 + pulse2 * 11).toFixed(1)}" fill="#059669" fill-opacity="${(0.28 * pulse2).toFixed(2)}"/>
        <circle cx="176" cy="278" r="5.5" fill="#059669"/>
      </g>
      <g opacity="${p.toFixed(3)}">
        <text x="${titleX.toFixed(1)}" y="205" font-family="Liberation Serif, DejaVu Serif" font-size="68" font-weight="bold" fill="#1C1917">Blackout</text>
        <text x="${titleX.toFixed(1)}" y="280" font-family="Liberation Serif, DejaVu Serif" font-style="italic" font-size="68" font-weight="bold" fill="#D94E28">Radars Active</text>
        <rect x="${titleX.toFixed(1)}" y="310" width="${(260 * easeOutExpo(t / 1.1)).toFixed(1)}" height="5" rx="2.5" fill="#1C1917"/>
      </g>
    `;
  } else if (t < 7.8) {
    // BEAT 2 (3.77 - 7.80s): Complete Air Superiority Kinetic Title + Jet Vector Arc
    const localT = t - 3.77;
    const pTitle = easeOutExpo(localT / 0.55);
    const pJet = easeInOutCubic(localT / 2.9);
    const pBar = easeOutCubic((localT - 0.6) / 2.2);
    const underlineW = 540 * easeOutExpo((localT - 0.2) / 0.8);

    // Quadratic bezier jet path cleanly above headline
    const jx = (1 - pJet) * (1 - pJet) * 90 + 2 * (1 - pJet) * pJet * 540 + pJet * pJet * 990;
    const jy = (1 - pJet) * (1 - pJet) * 146 + 2 * (1 - pJet) * pJet * 52 + pJet * pJet * 124;
    const angle = -12 + pJet * 20;

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#F2F2EE"/>
      ${GRID_SVG}
      <!-- Supersonic Flight Trajectory -->
      <path d="M 90 146 Q 540 52 990 124" fill="none" stroke="#E62E2D" stroke-opacity="0.22" stroke-width="3" stroke-dasharray="10 8"/>
      <path d="M 90 146 Q 540 52 990 124" fill="none" stroke="#E62E2D" stroke-width="4" stroke-dasharray="940" stroke-dashoffset="${(940 * (1 - pJet)).toFixed(1)}"/>
      <!-- Jet Vector Silhouette -->
      <g transform="translate(${jx.toFixed(1)}, ${jy.toFixed(1)}) rotate(${angle.toFixed(1)})">
        <polygon points="24,0 -16,-11 -8,0 -16,11" fill="#111111"/>
        <circle cx="-18" cy="0" r="4.5" fill="#E62E2D"/>
      </g>
      <!-- Hero Kinetic Headline -->
      <g transform="translate(0, ${((1 - pTitle) * 28).toFixed(1)})" opacity="${pTitle.toFixed(3)}">
        <text x="540" y="236" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-size="76" font-weight="bold" fill="#111111">Complete Air</text>
        <text x="540" y="318" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-style="italic" font-size="82" font-weight="bold" fill="#E62E2D">Superiority</text>
        <rect x="${(540 - underlineW / 2).toFixed(1)}" y="344" width="${underlineW.toFixed(1)}" height="6" rx="3" fill="#111111"/>
      </g>
      <!-- Days Progress Bar -->
      <g opacity="${easeOutCubic(localT / 0.9).toFixed(3)}">
        <rect x="270" y="386" width="540" height="10" rx="5" fill="#111111" fill-opacity="0.1"/>
        <rect x="270" y="386" width="${(540 * pBar).toFixed(1)}" height="10" rx="5" fill="#E62E2D"/>
      </g>
    `;
  } else if (t < 11.1) {
    // BEAT 3 (7.80 - 11.10s): Dual Fleet Split-Flap Deployment Lock
    const localT = t - 7.8;
    const pWest = springSnappy(localT / 0.55);
    const pEast = springSnappy((localT - 0.55) / 0.55);
    const westLock = clamp01((localT - 0.35) / 0.25);
    const eastLock = clamp01((localT - 0.9) / 0.25);

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#F3F4F7"/>
      ${GRID_SVG}
      <!-- Western Fleet Card -->
      <g transform="translate(110, ${(120 + (1 - pWest) * 42).toFixed(1)})" opacity="${clamp01(pWest).toFixed(3)}">
        <rect width="400" height="236" rx="22" fill="#FFFFFF" stroke="#11151C" stroke-opacity="0.12" stroke-width="2"/>
        <circle cx="54" cy="64" r="10" fill="${westLock > 0.5 ? '#059669' : '#FF5500'}"/>
        <text x="80" y="72" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="22" font-weight="bold" fill="#646B78">ARABIAN SEA</text>
        <text x="42" y="142" font-family="DejaVu Sans" font-size="40" font-weight="bold" fill="#11151C">Western Fleet</text>
        <rect x="42" y="176" width="144" height="36" rx="8" fill="#059669" fill-opacity="${(0.14 * westLock).toFixed(2)}"/>
        <text x="58" y="201" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="20" font-weight="bold" fill="#059669" opacity="${westLock.toFixed(2)}">READY</text>
      </g>
      <!-- Eastern Fleet Card -->
      <g transform="translate(570, ${(120 + (1 - pEast) * 42).toFixed(1)})" opacity="${clamp01(pEast).toFixed(3)}">
        <rect width="400" height="236" rx="22" fill="#FFFFFF" stroke="#11151C" stroke-opacity="0.12" stroke-width="2"/>
        <circle cx="54" cy="64" r="10" fill="${eastLock > 0.5 ? '#059669' : '#FF5500'}"/>
        <text x="80" y="72" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="22" font-weight="bold" fill="#646B78">BAY OF BENGAL</text>
        <text x="42" y="142" font-family="DejaVu Sans" font-size="40" font-weight="bold" fill="#11151C">Eastern Fleet</text>
        <rect x="42" y="176" width="144" height="36" rx="8" fill="#059669" fill-opacity="${(0.14 * eastLock).toFixed(2)}"/>
        <text x="58" y="201" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="20" font-weight="bold" fill="#059669" opacity="${eastLock.toFixed(2)}">READY</text>
      </g>
    `;
  } else if (t < 17.5) {
    // BEAT 4 (11.10 - 17.50s): Continuous Camera 1971 Subcontinent Map CGI (Karachi -> INS Vikrant / East Pakistan)
    const localT = t - 11.1;
    const pEnter = easeOutCubic(localT / 0.6);
    // Camera glides smoothly from Karachi (x=198) to East Pakistan (x=835) keeping full context crisp
    const panProgress = easeInOutCubic((localT - 1.5) / 2.2);
    const driftX = localT * 4;
    const camX = 180 - panProgress * 465 - driftX;
    const camZoom = 1.08 - Math.sin(panProgress * Math.PI) * 0.10;
    const karachiRing = easeOutExpo((localT - 0.3) / 0.8);
    const blockadeDraw = easeInOutCubic((localT - 2.1) / 1.7);
    const pulseWave = (Math.sin(localT * 5) + 1) * 0.5;

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#FBF8F3"/>
      ${GRID_SVG}
      <!-- Continuous Vector Subcontinent Map World -->
      <g opacity="${pEnter.toFixed(3)}" transform="translate(${camX.toFixed(1)}, 30) scale(${camZoom.toFixed(3)})">
        <!-- Simplified Stylised 1971 Subcontinent Coastline & Sea -->
        <path d="M 80 145 L 220 95 L 365 70 L 560 95 L 785 110 L 920 148 L 895 225 L 790 218 L 700 285 L 555 375 L 440 295 L 330 220 L 210 215 Z"
              fill="#EFE9DC" stroke="#1C1917" stroke-opacity="0.28" stroke-width="2.5" stroke-linejoin="round"/>
        <!-- East Pakistan Highlight Region -->
        <path d="M 795 142 L 882 148 L 875 215 L 795 208 Z"
              fill="#D94E28" fill-opacity="${(0.18 + 0.22 * blockadeDraw).toFixed(2)}" stroke="#D94E28" stroke-width="2.5"/>

        <!-- Karachi Target Vector (West Coast) -->
        <circle cx="198" cy="192" r="${(12 + karachiRing * 34 + pulseWave * 6).toFixed(1)}" fill="none" stroke="#D94E28" stroke-width="3" stroke-opacity="${(0.8 * karachiRing).toFixed(2)}"/>
        <circle cx="198" cy="192" r="9" fill="#D94E28"/>
        <text x="198" y="138" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-size="38" font-weight="bold" fill="#1C1917">Karachi</text>
        <text x="198" y="264" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="20" font-weight="bold" fill="#D94E2D">WESTERN STRIKE</text>

        <!-- Naval Route Arc Across Peninsula -->
        <path d="M 215 210 Q 540 390 835 238" fill="none" stroke="#059669" stroke-width="3.5" stroke-dasharray="10 8" stroke-dashoffset="${((1 - blockadeDraw) * 400).toFixed(1)}" opacity="${blockadeDraw.toFixed(2)}"/>

        <!-- INS Vikrant Naval Blockade (Bay of Bengal / East Pakistan) -->
        <g opacity="${blockadeDraw.toFixed(2)}">
          <circle cx="835" cy="238" r="${(26 + pulseWave * 18).toFixed(1)}" fill="#059669" fill-opacity="0.16" stroke="#059669" stroke-width="2.5"/>
          <polygon points="810,238 860,238 850,248 820,248" fill="#1C1917"/>
          <rect x="828" y="226" width="12" height="12" fill="#059669"/>
          <text x="835" y="122" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-size="38" font-weight="bold" fill="#1C1917">East Pakistan</text>
          <text x="835" y="302" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="21" font-weight="bold" fill="#059669">INS VIKRANT BLOCKADE</text>
        </g>
      </g>
    `;
  } else if (t < 22.8) {
    // BEAT 5 (17.50 - 22.80s): Patriotic Montage Atmospheric Waveform & 1971 Editorial Card
    const localT = t - 17.5;
    const p = easeOutCubic(localT / 0.7);
    const bars: string[] = [];
    for (let i = 0; i < 24; i++) {
      const h = 24 + Math.abs(Math.sin(localT * 6.5 + i * 0.55)) * 78;
      const x = 252 + i * 24;
      bars.push(`<rect x="${x}" y="${(275 - h / 2).toFixed(1)}" width="12" height="${h.toFixed(1)}" rx="6" fill="#D94E28" fill-opacity="${(0.45 + 0.45 * Math.sin(i * 0.3 + localT)).toFixed(2)}"/>`);
    }

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#181615"/>
      <!-- Subtle warm glow -->
      <circle cx="540" cy="230" r="240" fill="#D94E28" fill-opacity="0.14"/>
      <g opacity="${p.toFixed(3)}">
        <text x="540" y="168" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-style="italic" font-size="68" fill="#FBF8F3">1971 Operations</text>
        ${bars.join('')}
      </g>
    `;
  } else {
    // BEAT 6 (22.80 - 25.60s): Intelligence Confirmed Climax Stamp
    const localT = t - 22.8;
    const pText = easeOutCubic(localT / 0.45);
    const pStamp = springSnappy((localT - 0.5) / 0.45);
    const stampScale = 1.35 - 0.35 * clamp01(pStamp);

    sceneContent = `
      <rect width="${WIDTH}" height="${TOP_H}" fill="#FBF8F3"/>
      ${GRID_SVG}
      <g opacity="${pText.toFixed(3)}">
        <text x="540" y="198" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-size="68" font-weight="bold" fill="#1C1917">Intelligence Reports</text>
        <text x="540" y="274" text-anchor="middle" font-family="Liberation Serif, DejaVu Serif" font-style="italic" font-size="68" font-weight="bold" fill="#059669">Up To Date</text>
      </g>
      <g transform="translate(540, 355) scale(${stampScale.toFixed(3)})" opacity="${clamp01((localT - 0.45) / 0.25).toFixed(2)}">
        <rect x="-150" y="-30" width="300" height="58" rx="12" fill="none" stroke="#D94E28" stroke-width="4"/>
        <text x="0" y="9" text-anchor="middle" font-family="JetBrains Mono, DejaVu Sans Mono" font-size="28" font-weight="bold" fill="#D94E28">CONFIRMED</text>
      </g>
    `;
  }

  // Crisp bottom hairline divider + animated progress bar separating CGI canvas from live cinema frame
  const progressW = Math.round((t / TOTAL_DURATION) * WIDTH);
  const divider = `
    <rect x="0" y="${TOP_H - 5}" width="${WIDTH}" height="5" fill="#1C1917" fill-opacity="0.16"/>
    <rect x="0" y="${TOP_H - 5}" width="${progressW}" height="5" fill="#D94E28"/>
  `;
  const flash =
    flashOpacity > 0.01
      ? `<rect width="${WIDTH}" height="${TOP_H}" fill="#FFFFFF" fill-opacity="${flashOpacity.toFixed(3)}"/>`
      : '';

  return `<svg width="${WIDTH}" height="${TOP_H}" xmlns="http://www.w3.org/2000/svg">${sceneContent}${divider}${flash}</svg>`;
}

async function renderCgiStageMp4(outMp4: string): Promise<void> {
  console.log(`[CGI] Rendering ${TOTAL_FRAMES} vector CGI frames (${WIDTH}x${TOP_H} @ ${FPS}fps)...`);
  const ff = spawn(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${WIDTH}x${TOP_H}`,
      '-r',
      String(FPS),
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '16',
      '-pix_fmt',
      'yuv420p',
      outMp4,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const t = f / FPS;
    const svg = renderTopStageSvg(t);
    const rgba = await sharp(Buffer.from(svg)).raw().ensureAlpha().toBuffer();
    if (!ff.stdin.write(rgba)) {
      await new Promise<void>((resolve) => ff.stdin.once('drain', resolve));
    }
  }
  ff.stdin.end();

  await new Promise<void>((resolve, reject) => {
    ff.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg CGI pipe exited with code ${code}`));
    });
  });
  console.log(`[CGI] Rendered ${outMp4}`);
}

async function generateTensionBgmWav(outWav: string, durationSec: number): Promise<void> {
  const sampleRate = 48000;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const buffer = Buffer.alloc(44 + totalSamples * 4); // stereo 16-bit PCM

  // WAV Header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + totalSamples * 4, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(2, 22); // stereo
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(totalSamples * 4, 40);

  // Cinematic D-minor tactical tension pulse (55Hz sub, 110Hz/164.8Hz/220Hz warm drone + 110 BPM pulse)
  const beatPeriod = 60 / 110;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 0.8);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 1.2));
    const swell = 0.75 + 0.25 * Math.sin(t * 0.4);

    // Sub pulse envelope on every beat
    const beatPhase = (t % beatPeriod) / beatPeriod;
    const pulseEnv = Math.exp(-beatPhase * 6.5);

    const sub = Math.sin(2 * Math.PI * 55 * t) * (0.35 + 0.35 * pulseEnv);
    const fifth = Math.sin(2 * Math.PI * 82.41 * t) * 0.22;
    const padL =
      Math.sin(2 * Math.PI * 146.83 * t) * 0.12 +
      Math.sin(2 * Math.PI * 220.0 * t) * 0.08 +
      Math.sin(2 * Math.PI * 261.63 * t + 0.4) * 0.06;
    const padR =
      Math.sin(2 * Math.PI * 146.83 * t + 0.25) * 0.12 +
      Math.sin(2 * Math.PI * 220.0 * t + 0.35) * 0.08 +
      Math.sin(2 * Math.PI * 261.63 * t + 0.8) * 0.06;

    const env = fadeIn * fadeOut * swell * 0.55;
    const sampleL = Math.max(-0.98, Math.min(0.98, (sub + fifth + padL) * env));
    const sampleR = Math.max(-0.98, Math.min(0.98, (sub + fifth + padR) * env));

    buffer.writeInt16LE(Math.round(sampleL * 32767), 44 + i * 4);
    buffer.writeInt16LE(Math.round(sampleR * 32767), 44 + i * 4 + 2);
  }

  await fs.writeFile(outWav, buffer);
  console.log(`[BGM] Synthesized cinematic tension bed -> ${outWav}`);
}

async function buildMasterAudio(bgmWav: string, outAudioWav: string): Promise<void> {
  const sfxCues: Array<{ file: string; delayMs: number; vol: number }> = [
    { file: 'c06_subtle_impacts__01_clean_keynote_sub_hit.wav', delayMs: 0, vol: 0.24 },
    { file: 'c04_data_ticks__02_velvet_chart_riser_ticks.wav', delayMs: 1150, vol: 0.22 },
    { file: 'c01_transitions__04_clean_whip_cut.wav', delayMs: 3770, vol: 0.26 },
    { file: 'c05_payoff_chimes__03_emerald_success_spark.wav', delayMs: 4350, vol: 0.20 },
    { file: 'c02_tactile_clicks__03_split_flap_double_clack.wav', delayMs: 7800, vol: 0.26 },
    { file: 'c01_transitions__02_warm_paper_glide.wav', delayMs: 11100, vol: 0.28 },
    { file: 'c04_data_ticks__01_precision_odometer_roll.wav', delayMs: 13400, vol: 0.22 },
    { file: 'c06_subtle_impacts__04_warm_editorial_chord_swell.wav', delayMs: 17500, vol: 0.22 },
    { file: 'c02_tactile_clicks__04_camera_shutter_snap.wav', delayMs: 22800, vol: 0.25 },
    { file: 'c05_payoff_chimes__01_warm_glass_fifth.wav', delayMs: 23500, vol: 0.24 },
  ];

  const args: string[] = ['-y', '-hide_banner', '-loglevel', 'error', '-i', RAW_VIDEO, '-i', bgmWav];
  for (const cue of sfxCues) {
    args.push('-i', path.join(SFX_DIR, cue.file));
  }

  // Downmix 5.1 dialogue cleanly to stereo (preserving FC clarity), duck BGM -26 dB below speech, mix SFX
  const filterParts: string[] = [
    '[0:a]pan=stereo|FL=FC+0.65*FL+0.4*BL|FR=FC+0.65*FR+0.4*BR,aresample=48000,highpass=f=75,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=120,atrim=0:25.6,asetpts=PTS-STARTPTS[dlg]',
    '[1:a]aresample=48000,volume=0.065,atrim=0:25.6,asetpts=PTS-STARTPTS[bgm]',
  ];

  const sfxLabels: string[] = [];
  sfxCues.forEach((cue, idx) => {
    const inputIdx = idx + 2;
    const label = `sfx${idx}`;
    filterParts.push(
      `[${inputIdx}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${cue.vol},adelay=${cue.delayMs}|${cue.delayMs}[${label}]`,
    );
    sfxLabels.push(`[${label}]`);
  });

  const mixInputs = ['[dlg]', '[bgm]', ...sfxLabels].join('');
  filterParts.push(
    `${mixInputs}amix=inputs=${2 + sfxCues.length}:duration=first:dropout_transition=0:normalize=0,afade=t=out:st=25.1:d=0.5[aout]`,
  );

  args.push('-filter_complex', filterParts.join(';'), '-map', '[aout]', '-ar', '48000', '-ac', '2', outAudioWav);
  await execFileAsync('ffmpeg', args, { maxBuffer: 20 * 1024 * 1024 });
  console.log(`[Audio] Mixed dialogue + tension BGM + 10 curated SFX -> ${outAudioWav}`);
}

async function loudnormTwoPassMux(videoIn: string, audioIn: string, finalOut: string): Promise<void> {
  const measure = await execFileAsync(
    'ffmpeg',
    [
      '-hide_banner',
      '-i',
      audioIn,
      '-af',
      'loudnorm=I=-14.0:TP=-1.0:LRA=11:print_format=json',
      '-f',
      'null',
      '-',
    ],
    { maxBuffer: 10 * 1024 * 1024 },
  );
  const match = (measure.stderr || '').match(/\{\s*"input_i"[\s\S]*?\}/);
  if (!match) throw new Error('loudnorm measure failed');
  const stats = JSON.parse(match[0]);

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
      videoIn,
      '-i',
      audioIn,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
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
      finalOut,
    ],
    { maxBuffer: 20 * 1024 * 1024 },
  );
  console.log(`[Master] Exported -14.0 LUFS YouTube Short -> ${finalOut}`);
}

async function compositeMasterVideo(cgiMp4: string, outVideoOnly: string): Promise<void> {
  // Center cinema band (y=460..1460) gets rhythmic beat punch-in zoom via zoompan d=1 (subpixel smooth),
  // warm cinematic color grade, and subtle film grain; Top bar (y=0..460) gets our 30fps vector CGI stage.
  const zoomExpr =
    "if(lt(in_time,3.77),1+0.05*(in_time/3.77)," +
    "if(lt(in_time,7.80),1.04+0.04*((in_time-3.77)/4.03)," +
    "if(lt(in_time,11.10),1.03+0.05*((in_time-7.80)/3.30)," +
    "if(lt(in_time,17.50),1+0.04*((in_time-11.10)/6.40)," +
    "if(lt(in_time,22.80),1.03+0.05*((in_time-17.50)/5.30)," +
    "1.06+0.05*((in_time-22.80)/2.80))))))";

  const filterComplex = [
    `[0:v]trim=0:${TOTAL_DURATION},setpts=PTS-STARTPTS,split=2[base][center_src]`,
    `[center_src]crop=1080:1000:0:460,zoompan=z='${zoomExpr}':d=1:s=1080x1000:fps=${FPS}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)',eq=contrast=1.06:saturation=1.10:brightness=0.01,unsharp=5:5:0.4:5:5:0.0,noise=alls=4:allf=t[center_graded]`,
    `[base][center_graded]overlay=0:460[with_center]`,
    `[with_center][1:v]overlay=0:0,fade=t=out:st=25.25:d=0.35[vout]`,
  ].join(';');

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      RAW_VIDEO,
      '-i',
      cgiMp4,
      '-filter_complex',
      filterComplex,
      '-map',
      '[vout]',
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      outVideoOnly,
    ],
    { maxBuffer: 20 * 1024 * 1024 },
  );
  console.log(`[VFX] Composited center zoom/grade + CGI stage -> ${outVideoOnly}`);
}

async function createFocusedShortCut(
  masterMp4: string,
  outMp4: string,
  startSec: number,
  endSec: number,
  fadeIn = 0.0,
): Promise<void> {
  const dur = Math.round((endSec - startSec) * 100) / 100;
  const tmpCut = outMp4.replace(/\.mp4$/, '_tmp.mp4');
  const vfParts = ['setpts=PTS-STARTPTS'];
  if (fadeIn > 0) vfParts.push(`fade=t=in:st=0:d=${fadeIn}`);
  vfParts.push(`fade=t=out:st=${Math.max(0, dur - 0.3).toFixed(2)}:d=0.3`);

  const afParts = ['asetpts=PTS-STARTPTS'];
  if (fadeIn > 0) afParts.push(`afade=t=in:st=0:d=${fadeIn}`);
  afParts.push(`afade=t=out:st=${Math.max(0, dur - 0.3).toFixed(2)}:d=0.3`);

  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      String(startSec),
      '-i',
      masterMp4,
      '-t',
      String(dur),
      '-vf',
      vfParts.join(','),
      '-af',
      afParts.join(','),
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '18',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '320k',
      '-movflags',
      '+faststart',
      tmpCut,
    ],
    { maxBuffer: 20 * 1024 * 1024 },
  );

  // Re-normalize cut clip to exact -14.0 LUFS
  const tmpAudio = tmpCut.replace(/\.mp4$/, '.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-hide_banner',
    '-loglevel',
    'error',
    '-i',
    tmpCut,
    '-vn',
    '-ar',
    '48000',
    '-ac',
    '2',
    tmpAudio,
  ]);
  await loudnormTwoPassMux(tmpCut, tmpAudio, outMp4);
  await fs.rm(tmpCut, { force: true });
  await fs.rm(tmpAudio, { force: true });
}

async function main() {
  await fs.mkdir(TMP_DIR, { recursive: true });
  await fs.mkdir(OUTPUT_DIR, { recursive: true });

  const cgiMp4 = path.join(TMP_DIR, 'cgi_stage.mp4');
  const bgmWav = path.join(TMP_DIR, 'tension_bgm.wav');
  const mixWav = path.join(TMP_DIR, 'master_mix.wav');
  const compMp4 = path.join(TMP_DIR, 'composited_video.mp4');

  const masterShort = path.join(OUTPUT_DIR, 'Short_01_1971_War_Room_Master_Edit.mp4');
  const hookShort = path.join(OUTPUT_DIR, 'Short_02_Air_Superiority_Hook_Cut.mp4');
  const navalShort = path.join(OUTPUT_DIR, 'Short_03_Naval_Blockade_Strategy_Cut.mp4');

  await renderCgiStageMp4(cgiMp4);
  await generateTensionBgmWav(bgmWav, TOTAL_DURATION);
  await buildMasterAudio(bgmWav, mixWav);
  await compositeMasterVideo(cgiMp4, compMp4);
  await loudnormTwoPassMux(compMp4, mixWav, masterShort);

  // Create two focused high-retention YT Shorts cuts from the CGI/VFX master
  await createFocusedShortCut(masterShort, hookShort, 0.0, 10.35, 0.0);
  await createFocusedShortCut(masterShort, navalShort, 11.1, 25.6, 0.2);

  await fs.rm(TMP_DIR, { recursive: true, force: true });
  console.log('ALL YOUTUBE SHORTS RENDERED CLEANLY IN output/');
}

main().catch((err) => {
  console.error('Render failed:', err);
  process.exit(1);
});
