import React, { useRef, useState } from 'react';
import { Volume2, Square, Film, Sparkles } from 'lucide-react';
import type { AssetsPayload } from '../types';

interface MotionSfxStudioProps {
  assets: AssetsPayload;
}

const SFX_CATEGORY_LABELS: Record<string, string> = {
  c01_transitions: 'Transitions',
  c02_tactile_clicks: 'Tactile Clicks',
  c03_ui_pops: 'UI Pops',
  c04_data_ticks: 'Data Ticks',
  c05_payoff_chimes: 'Payoff Chimes',
  c06_subtle_impacts: 'Subtle Impacts',
};

export const MotionSfxStudio: React.FC<MotionSfxStudioProps> = ({ assets }) => {
  const [motionAspect, setMotionAspect] = useState<'16x9' | '9x16'>('16x9');
  const [playingSfx, setPlayingSfx] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const toggleSfx = (url: string, name: string) => {
    if (playingSfx === name && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlayingSfx(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingSfx(name);
    audio.onended = () => setPlayingSfx(null);
    audio.play().catch(() => setPlayingSfx(null));
  };

  const sfxGroups = assets.soundEffects.reduce<Record<string, typeof assets.soundEffects>>(
    (acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    },
    {},
  );

  return (
    <div className="space-y-8">
      {/* Motion Examples */}
      <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
              60fps Motion Choreography Examples
            </h2>
            <p className="text-sm text-[#646B78] mt-1">
              {assets.motionChoreography.timing_pattern}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#F3F4F7] p-1 border border-slate-200/80">
            <button
              type="button"
              onClick={() => setMotionAspect('16x9')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                motionAspect === '16x9'
                  ? 'bg-white text-[#11151C] shadow-sm'
                  : 'text-[#646B78] hover:text-[#11151C]'
              }`}
            >
              16:9 Clips
            </button>
            <button
              type="button"
              onClick={() => setMotionAspect('9x16')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                motionAspect === '9x16'
                  ? 'bg-white text-[#11151C] shadow-sm'
                  : 'text-[#646B78] hover:text-[#11151C]'
              }`}
            >
              9:16 Clips
            </button>
          </div>
        </div>

        {/* Easing Curves */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 my-4">
          {Object.entries(assets.motionChoreography.easing_functions || {}).map(([name, fn]) => (
            <div key={name} className="bg-[#F8FAFC] rounded-xl px-3.5 py-2.5 border border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0055FF]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{name}</span>
              </div>
              <code className="font-mono-code text-[11px] text-[#646B78] block mt-1">{fn}</code>
            </div>
          ))}
        </div>

        <div
          className={
            motionAspect === '16x9'
              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pt-2'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 pt-2'
          }
        >
          {assets.motionExamples.map((ex) => {
            const videoUrl = motionAspect === '16x9' ? ex.url16x9 : ex.url9x16;
            return (
              <div
                key={ex.id}
                className="rounded-xl overflow-hidden border border-slate-200/80 bg-[#F8FAFC] flex flex-col"
              >
                {videoUrl ? (
                  <video
                    key={videoUrl}
                    src={videoUrl}
                    controls
                    loop
                    muted
                    playsInline
                    className={
                      motionAspect === '16x9'
                        ? 'w-full aspect-video bg-black object-cover'
                        : 'w-full aspect-[9/16] bg-black object-cover'
                    }
                  />
                ) : (
                  <div className="aspect-video flex items-center justify-center text-xs text-[#646B78]">
                    Unavailable in {motionAspect}
                  </div>
                )}
                <div className="p-3.5 bg-white flex-1">
                  <div className="font-mono-code text-xs font-semibold text-[#11151C]">{ex.id}</div>
                  <p className="text-xs text-[#646B78] mt-1 leading-relaxed">{ex.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sound Effects Bank */}
      <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
            Curated Sound Effects ({assets.soundEffects.length} WAVs)
          </h2>
          <p className="text-sm text-[#646B78] mt-1">
            Click any effect to audition. Mix around -26 dB relative to dialogue.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pt-5">
          {Object.entries(sfxGroups).map(([cat, items]) => (
            <div key={cat} className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
              <div className="text-xs font-mono-label uppercase tracking-wider text-[#FF5500] mb-3">
                {SFX_CATEGORY_LABELS[cat] || cat}
              </div>
              <div className="space-y-2">
                {items.map((sfx) => {
                  const isPlaying = playingSfx === sfx.name;
                  const shortLabel = sfx.name.replace(`${cat}__`, '').replace('.wav', '');
                  return (
                    <button
                      key={sfx.name}
                      type="button"
                      onClick={() => toggleSfx(sfx.url, sfx.name)}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs font-medium transition border ${
                        isPlaying
                          ? 'bg-[#FF5500] text-white border-[#FF5500]'
                          : 'bg-white text-[#11151C] border-slate-200/70 hover:border-[#FF5500]'
                      }`}
                    >
                      <span className="font-mono-code truncate">{shortLabel}</span>
                      {isPlaying ? (
                        <Square className="w-3.5 h-3.5 shrink-0 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#646B78]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* B-Rolls */}
      <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70">
        <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
          <Film className="w-5 h-5 text-[#0055FF]" />
          <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
            Curated B-Roll Clips ({assets.bRolls.length})
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-5">
          {assets.bRolls.map((clip) => (
            <div key={clip.name} className="rounded-xl overflow-hidden border border-slate-200/80 bg-[#F8FAFC]">
              <video src={clip.url} controls playsInline className="w-full aspect-video bg-black" />
              <div className="p-3 bg-white flex items-center justify-between">
                <span className="font-mono-code text-xs text-[#11151C] truncate">{clip.name}</span>
                <a
                  href={clip.url}
                  download={clip.name}
                  className="text-xs font-semibold text-[#0055FF] hover:underline shrink-0"
                >
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
