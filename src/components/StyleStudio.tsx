import React, { useState } from 'react';
import { Copy, Check, Maximize2, X, ShieldAlert } from 'lucide-react';
import type { AssetsPayload, StyleDirection } from '../types';

interface StyleStudioProps {
  assets: AssetsPayload;
}

export const StyleStudio: React.FC<StyleStudioProps> = ({ assets }) => {
  const [aspect, setAspect] = useState<'16x9' | '9x16'>('16x9');
  const [selectedId, setSelectedId] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; title: string; ratio: '16x9' | '9x16' } | null>(null);

  const visibleDirections =
    selectedId === 'all'
      ? assets.directions
      : assets.directions.filter((d) => d.id === selectedId);

  const copyRecipe = async (dir: StyleDirection) => {
    const payload = {
      id: dir.id,
      name: dir.name,
      palette: dir.palette,
      grid_spec: dir.grid_spec,
      fonts: dir.fonts,
      card_shadow_css: dir.card_shadow_css,
    };
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopiedId(dir.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Anti-Bloat Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl p-5 shadow-[0_12px_36px_rgba(17,21,28,0.05)] border border-slate-200/70">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
                Surviving Light-Theme Directions
              </h2>
              <p className="text-sm text-[#646B78] mt-1">
                Discovered dynamically on disk across 16:9 widescreen and 9:16 vertical folders.
              </p>
            </div>

            <div className="inline-flex rounded-xl bg-[#F3F4F7] p-1 border border-slate-200/80">
              <button
                type="button"
                onClick={() => setAspect('16x9')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  aspect === '16x9'
                    ? 'bg-white text-[#11151C] shadow-sm'
                    : 'text-[#646B78] hover:text-[#11151C]'
                }`}
              >
                16:9 Widescreen
              </button>
              <button
                type="button"
                onClick={() => setAspect('9x16')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                  aspect === '9x16'
                    ? 'bg-white text-[#11151C] shadow-sm'
                    : 'text-[#646B78] hover:text-[#11151C]'
                }`}
              >
                9:16 Vertical
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedId('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                selectedId === 'all'
                  ? 'bg-[#11151C] text-white'
                  : 'bg-[#F3F4F7] text-[#646B78] hover:text-[#11151C]'
              }`}
            >
              All ({assets.directions.length})
            </button>
            {assets.directions.map((dir) => (
              <button
                key={dir.id}
                type="button"
                onClick={() => setSelectedId(dir.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                  selectedId === dir.id
                    ? 'bg-[#FF5500] text-white'
                    : 'bg-[#F3F4F7] text-[#646B78] hover:text-[#11151C]'
                }`}
              >
                {dir.id.split('_')[0].toUpperCase()} ({aspect === '16x9' ? dir.stills16x9.length : dir.stills9x16.length})
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-[0_12px_36px_rgba(17,21,28,0.05)] border border-slate-200/70">
          <div className="flex items-center gap-2 text-xs font-mono-label uppercase tracking-wider text-[#FF5500]">
            <ShieldAlert className="w-4 h-4" />
            <span>Hard Visual Rules</span>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-[#646B78] leading-relaxed">
            {assets.hardVisualProhibitions.map((rule, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="text-[#11151C] font-semibold">{idx + 1}.</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Direction Cards */}
      <div className="space-y-6">
        {visibleDirections.map((dir) => {
          const stills = aspect === '16x9' ? dir.stills16x9 : dir.stills9x16;
          const swatches = Object.entries(dir.palette || {}).filter(
            ([, v]) => typeof v === 'string' && v.startsWith('#'),
          );

          return (
            <section
              key={dir.id}
              className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="max-w-2xl">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-label text-xs font-semibold uppercase tracking-wider text-[#FF5500]">
                      {dir.id}
                    </span>
                    <span className="text-xs text-[#646B78]">
                      {stills.length} {aspect} surviving {stills.length === 1 ? 'frame' : 'frames'}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold tracking-tight text-[#11151C] mt-1">
                    {dir.name}
                  </h3>
                  <p className="text-sm text-[#646B78] mt-1">{dir.vibe}</p>
                </div>

                <div className="flex items-center gap-3">
                  {swatches.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      {swatches.map(([token, hex]) => (
                        <div key={token} className="group relative">
                          <div
                            title={`${token}: ${hex}`}
                            className="w-6 h-6 rounded-md border border-slate-300/80 shadow-xs"
                            style={{ backgroundColor: hex }}
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => copyRecipe(dir)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F3F4F7] hover:bg-slate-200/70 text-[#11151C] transition"
                  >
                    {copiedId === dir.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Tokens
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Technical Tokens */}
              {(dir.grid_spec || dir.fonts) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 py-4 text-xs">
                  {dir.grid_spec && (
                    <div className="bg-[#F8FAFC] rounded-xl px-3.5 py-2.5 border border-slate-100">
                      <span className="font-mono-label uppercase tracking-wider text-[#646B78] block mb-0.5">
                        Grid Specification
                      </span>
                      <span className="text-[#11151C] font-medium">{dir.grid_spec}</span>
                    </div>
                  )}
                  {dir.fonts && (
                    <div className="bg-[#F8FAFC] rounded-xl px-3.5 py-2.5 border border-slate-100">
                      <span className="font-mono-label uppercase tracking-wider text-[#646B78] block mb-0.5">
                        Typography
                      </span>
                      <span className="text-[#11151C] font-medium">
                        {Object.entries(dir.fonts)
                          .map(([role, spec]) => `${role}: ${spec}`)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Stills Gallery */}
              {stills.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#646B78]">
                  No surviving {aspect} stills on disk for this direction.
                </div>
              ) : (
                <div
                  className={
                    aspect === '16x9'
                      ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pt-2'
                      : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4 pt-2'
                  }
                >
                  {stills.map((still) => (
                    <button
                      key={still.name}
                      type="button"
                      onClick={() => setLightbox({ url: still.url, title: still.name, ratio: aspect })}
                      className="group text-left rounded-xl overflow-hidden border border-slate-200/80 bg-[#F8FAFC] hover:border-[#FF5500] transition relative"
                    >
                      <div className={aspect === '16x9' ? 'aspect-video bg-slate-100' : 'aspect-[9/16] bg-slate-100'}>
                        <img
                          src={still.url}
                          alt={still.name}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 bg-white">
                        <span className="font-mono-code text-[11px] text-[#11151C] truncate">
                          {still.name.replace(`${dir.id}__`, '')}
                        </span>
                        <Maximize2 className="w-3.5 h-3.5 text-[#646B78] shrink-0 group-hover:text-[#FF5500]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between">
              <span className="font-mono-code text-xs text-[#11151C] truncate">{lightbox.title}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-[#646B78]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-[#F3F4F7] flex items-center justify-center overflow-auto">
              <img
                src={lightbox.url}
                alt={lightbox.title}
                className={
                  lightbox.ratio === '9x16'
                    ? 'max-h-[78vh] w-auto rounded-xl shadow-lg'
                    : 'max-h-[78vh] w-full object-contain rounded-xl shadow-lg'
                }
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
