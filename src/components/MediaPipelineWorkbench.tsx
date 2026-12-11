import React, { useState } from 'react';
import {
  Scissors,
  Sliders,
  Search,
  Upload,
  Volume2,
  GitCompare,
  Loader2,
  Download,
  AlertCircle,
} from 'lucide-react';
import type {
  LoudnessResult,
  ProbeResult,
  ShortsManifest,
  SyncOffsetResult,
  WorkspaceMediaEntry,
} from '../types';

interface MediaPipelineWorkbenchProps {
  mediaFiles: WorkspaceMediaEntry[];
  renderedShorts: ShortsManifest[];
  onRefreshWorkspace: () => Promise<void>;
}

export const MediaPipelineWorkbench: React.FC<MediaPipelineWorkbenchProps> = ({
  mediaFiles,
  renderedShorts,
  onRefreshWorkspace,
}) => {
  const [selectedPath, setSelectedPath] = useState<string>(
    mediaFiles.find((m) => m.category === 'raw')?.relPath || mediaFiles[0]?.relPath || '',
  );
  const [syncSecondaryPath, setSyncSecondaryPath] = useState<string>(
    mediaFiles[0]?.relPath || '',
  );

  const [clipsArg, setClipsArg] = useState<string>('');
  const [maxClips, setMaxClips] = useState<number>(3);
  const [clipLen, setClipLen] = useState<number>(15);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<ProbeResult | null>(null);
  const [loudnessResult, setLoudnessResult] = useState<LoudnessResult | null>(null);
  const [syncResult, setSyncResult] = useState<SyncOffsetResult | null>(null);
  const [latestShorts, setLatestShorts] = useState<ShortsManifest | null>(null);
  const [whisperNote, setWhisperNote] = useState<string | null>(null);

  const activeMedia = mediaFiles.find((m) => m.relPath === selectedPath);
  const outputShorts = mediaFiles.filter((m) => m.category === 'output');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setBusyAction('upload');
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/media/upload', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      await onRefreshWorkspace();
      setSelectedPath(data.relPath);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyAction(null);
      e.target.value = '';
    }
  };

  const runProbe = async () => {
    if (!selectedPath) return;
    setErrorMsg(null);
    setBusyAction('probe');
    try {
      const res = await fetch('/api/pipeline/probe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: selectedPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Probe failed');
      setProbeResult(data);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const runCutShorts = async () => {
    if (!selectedPath) return;
    setErrorMsg(null);
    setBusyAction('shorts');
    try {
      const res = await fetch('/api/pipeline/cut-shorts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filePath: selectedPath,
          clipsArg: clipsArg.trim() || undefined,
          maxClips,
          clipLen,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Shorts render failed');
      setLatestShorts(data);
      await onRefreshWorkspace();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const runMaster14Lufs = async () => {
    if (!selectedPath) return;
    setErrorMsg(null);
    setBusyAction('master');
    try {
      const res = await fetch('/api/pipeline/master', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath: selectedPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mastering failed');
      setLoudnessResult(data);
      await onRefreshWorkspace();
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const runSync = async () => {
    if (!selectedPath || !syncSecondaryPath) return;
    setErrorMsg(null);
    setBusyAction('sync');
    try {
      const res = await fetch('/api/pipeline/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoPath: selectedPath, audioPath: syncSecondaryPath }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Sync calculation failed');
      setSyncResult(data);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setBusyAction(null);
    }
  };

  const checkTranscribe = async () => {
    setBusyAction('transcribe');
    setWhisperNote(null);
    try {
      const res = await fetch('/api/pipeline/transcribe', { method: 'POST' });
      const data = await res.json();
      setWhisperNote(`${data.error} ${data.alternative || ''}`);
    } finally {
      setBusyAction(null);
    }
  };

  const allShortBatches = latestShorts
    ? [latestShorts, ...renderedShorts.filter((b) => b.sourceFile !== latestShorts.sourceFile)]
    : renderedShorts;

  return (
    <div className="space-y-6">
      {/* Source Selector & Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
                FFmpeg Media Pipeline
              </h2>
              <p className="text-sm text-[#646B78] mt-0.5">
                Ported from <code className="font-mono-code">cut_shorts.py</code> and{' '}
                <code className="font-mono-code">video_pipeline.py</code> to Node.js.
              </p>
            </div>

            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#11151C] text-white text-xs font-semibold cursor-pointer hover:bg-slate-800 transition">
              <Upload className="w-3.5 h-3.5" />
              <span>{busyAction === 'upload' ? 'Uploading...' : 'Upload Media'}</span>
              <input
                type="file"
                accept=".mp4,.mov,.mkv,.webm,.wav,.mp3,.m4a"
                onChange={handleUpload}
                className="hidden"
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-mono-label uppercase tracking-wider text-[#646B78] mb-1.5">
              Active Workspace Video / Audio
            </label>
            <select
              value={selectedPath}
              onChange={(e) => setSelectedPath(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-medium text-[#11151C] focus:outline-none focus:border-[#FF5500]"
            >
              {mediaFiles.map((m) => (
                <option key={m.relPath} value={m.relPath}>
                  [{m.category.toUpperCase()}] {m.name} ({m.sizeMb} MB)
                </option>
              ))}
            </select>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Pipeline Action Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 9:16 Shorts Cutter */}
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-bold text-[#11151C]">
                <Scissors className="w-4 h-4 text-[#FF5500]" />
                <span>9:16 Vertical Shorts Cutter</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-[#646B78] block mb-1">Max Clips</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={maxClips}
                    onChange={(e) => setMaxClips(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#646B78] block mb-1">Target Sec</label>
                  <input
                    type="number"
                    min={5}
                    max={60}
                    value={clipLen}
                    onChange={(e) => setClipLen(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] text-[#646B78] block mb-1">
                  Optional Custom Ranges (e.g. 0-8,10-20)
                </label>
                <input
                  type="text"
                  value={clipsArg}
                  onChange={(e) => setClipsArg(e.target.value)}
                  placeholder="Leave blank for silencedetect auto-snap"
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono-code"
                />
              </div>
              <button
                type="button"
                disabled={!selectedPath || busyAction !== null}
                onClick={runCutShorts}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl bg-[#FF5500] hover:bg-[#e04b00] disabled:opacity-50 text-white text-xs font-semibold transition"
              >
                {busyAction === 'shorts' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scissors className="w-3.5 h-3.5" />}
                <span>Render 1080x1920 Shorts</span>
              </button>
            </div>

            {/* Probe + Master + Sync */}
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#11151C]">
                  <Sliders className="w-4 h-4 text-[#0055FF]" />
                  <span>Inspect & Master Audio</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!selectedPath || busyAction !== null}
                    onClick={runProbe}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0055FF] text-[#11151C] text-xs font-semibold transition disabled:opacity-50"
                  >
                    {busyAction === 'probe' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>FFprobe</span>
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPath || busyAction !== null}
                    onClick={runMaster14Lufs}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0055FF] hover:bg-blue-700 text-white text-xs font-semibold transition disabled:opacity-50"
                  >
                    {busyAction === 'master' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>-14 LUFS</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-bold text-[#11151C]">
                  <GitCompare className="w-4 h-4 text-[#059669]" />
                  <span>16kHz Envelope A/V Sync</span>
                </div>
                <select
                  value={syncSecondaryPath}
                  onChange={(e) => setSyncSecondaryPath(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                >
                  {mediaFiles.map((m) => (
                    <option key={m.relPath} value={m.relPath}>
                      Compare vs: {m.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!selectedPath || !syncSecondaryPath || busyAction !== null}
                    onClick={runSync}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold transition disabled:opacity-50"
                  >
                    {busyAction === 'sync' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCompare className="w-3.5 h-3.5" />}
                    <span>Compute Offset</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={checkTranscribe}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-[#646B78] hover:text-[#11151C] text-xs font-medium"
                  >
                    Whisper Status
                  </button>
                </div>
              </div>
            </div>
          </div>

          {whisperNote && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
              {whisperNote}
            </div>
          )}
        </div>

        {/* Live Media Preview + Telemetry */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-4">
          <div className="text-xs font-mono-label uppercase tracking-wider text-[#646B78]">
            Source Preview
          </div>
          {activeMedia ? (
            <video
              key={activeMedia.url}
              src={activeMedia.url}
              controls
              playsInline
              className="w-full aspect-video rounded-xl bg-black"
            />
          ) : (
            <div className="aspect-video rounded-xl bg-[#F8FAFC] flex items-center justify-center text-xs text-[#646B78]">
              Select a video to preview
            </div>
          )}

          {probeResult && (
            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-4 space-y-2">
              <div className="text-xs font-bold text-[#11151C]">FFprobe Telemetry</div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono-code">
                <div>Resolution: {probeResult.width}x{probeResult.height}</div>
                <div>Duration: {probeResult.duration.toFixed(2)}s</div>
                <div>Video: {probeResult.videoCodec || 'none'} ({probeResult.fps} fps)</div>
                <div>Audio: {probeResult.hasAudio ? `${probeResult.audioCodec} @ ${probeResult.sampleRate}Hz` : 'none'}</div>
              </div>
            </div>
          )}

          {loudnessResult && (
            <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">
                  Mastered -14.0 LUFS ({loudnessResult.elapsedSec}s)
                </span>
                <a
                  href={loudnessResult.outputUrl}
                  download={loudnessResult.outputFileName}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono-code text-emerald-900">
                <div>Input LUFS: {loudnessResult.measuredI}</div>
                <div>True Peak: {loudnessResult.measuredTp} dBTP</div>
                <div>LRA: {loudnessResult.measuredLra} LU</div>
                <div>Offset: {loudnessResult.targetOffset} dB</div>
              </div>
            </div>
          )}

          {syncResult && (
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 space-y-1">
              <div className="text-xs font-bold text-blue-900">
                Sync Offset: {syncResult.offsetSec}s
              </div>
              <p className="text-xs text-blue-800">{syncResult.interpretation}</p>
            </div>
          )}
        </div>
      </div>

      {/* Produced CGI/VFX YouTube Shorts in output/ */}
      {outputShorts.length > 0 && (
        <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-extrabold tracking-tight text-[#11151C]">
                Produced YouTube Shorts (CGI / VFX / -14 LUFS)
              </h3>
              <p className="text-xs text-[#646B78]">
                Rendered from raw footage with custom vector CGI overlays, tension BGM, curated SFX, and EBU R128 mastering.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {outputShorts.map((item) => (
              <div
                key={item.relPath}
                className="rounded-xl overflow-hidden border border-slate-200/80 bg-[#F8FAFC]"
              >
                <video
                  src={item.url}
                  controls
                  playsInline
                  className="w-full aspect-[9/16] bg-black"
                />
                <div className="p-3 bg-white flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono-code text-xs text-[#11151C] truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-[#646B78]">
                      1080x1920 · {item.sizeMb} MB
                    </div>
                  </div>
                  <a
                    href={item.url}
                    download={item.name}
                    className="p-1.5 rounded-lg bg-[#F3F4F7] hover:bg-slate-200 text-[#11151C]"
                    title="Download Short"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rendered 9:16 Shorts Output */}
      {allShortBatches.length > 0 && (
        <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-5">
          <h3 className="text-lg font-extrabold tracking-tight text-[#11151C]">
            Rendered 9:16 Vertical Shorts
          </h3>
          {allShortBatches.map((batch) => (
            <div key={`${batch.sourceFile}-${batch.renderedAt}`} className="space-y-3 pt-2 border-t border-slate-100 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#646B78]">
                <div>
                  <span className="font-semibold text-[#11151C]">{batch.sourceFile}</span> ·{' '}
                  {batch.sourceResolution} · {batch.sourceDurationSec}s · rendered in {batch.renderElapsedSec}s ({batch.mode})
                </div>
                {batch.speechOnsetsSec?.length > 0 && (
                  <div className="font-mono-code text-[11px]">
                    Speech onsets: {batch.speechOnsetsSec.slice(0, 6).join('s, ')}s
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {batch.shorts.map((short) => (
                  <div
                    key={short.fileName}
                    className="rounded-xl overflow-hidden border border-slate-200/80 bg-[#F8FAFC]"
                  >
                    <video
                      src={short.url}
                      controls
                      playsInline
                      className="w-full aspect-[9/16] bg-black"
                    />
                    <div className="p-3 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono-code text-xs text-[#11151C] truncate">
                          {short.fileName}
                        </div>
                        <div className="text-[11px] text-[#646B78]">
                          {short.startSec}s – {short.endSec}s · {short.sizeMb} MB
                        </div>
                      </div>
                      <a
                        href={short.url}
                        download={short.fileName}
                        className="p-1.5 rounded-lg bg-[#F3F4F7] hover:bg-slate-200 text-[#11151C]"
                        title="Download Short"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
