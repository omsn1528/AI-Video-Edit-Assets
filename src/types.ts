export interface MediaFileRef {
  name: string;
  url: string;
}

export interface StyleDirection {
  id: string;
  name: string;
  vibe: string;
  palette?: Record<string, string>;
  grid_spec?: string;
  fonts?: Record<string, string>;
  card_shadow_css?: string;
  usage_note?: string;
  survivingCount: number;
  stills16x9: MediaFileRef[];
  stills9x16: MediaFileRef[];
}

export interface MotionExample {
  id: string;
  description: string;
  url16x9: string | null;
  url9x16: string | null;
}

export interface SoundEffectItem {
  name: string;
  category: string;
  url: string;
}

export interface BRollItem {
  name: string;
  relPath: string;
  url: string;
}

export interface AssetsPayload {
  hardVisualProhibitions: string[];
  aspectRatios: Record<string, { width: number; height: number; use_case: string }>;
  motionChoreography: {
    fps: number;
    codec: string;
    timing_pattern: string;
    easing_functions: Record<string, string>;
  };
  directions: StyleDirection[];
  motionExamples: MotionExample[];
  soundEffects: SoundEffectItem[];
  bRolls: BRollItem[];
}

export interface WorkspaceMediaEntry {
  name: string;
  category: 'raw' | 'incoming' | 'output' | 'broll';
  relPath: string;
  url: string;
  sizeMb: number;
  modifiedAt: string;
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

export interface BeatTableFile {
  fileName: string;
  content: string;
}

export interface DocItem {
  id: string;
  title: string;
  fileName: string;
  content: string;
}
