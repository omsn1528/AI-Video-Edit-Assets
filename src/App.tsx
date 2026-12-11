import React, { useCallback, useEffect, useState } from 'react';
import { Layers, PlayCircle, Scissors, FileText, Loader2 } from 'lucide-react';
import type {
  AssetsPayload,
  BeatTableFile,
  DocItem,
  ShortsManifest,
  WorkspaceMediaEntry,
} from './types';
import { StyleStudio } from './components/StyleStudio';
import { MotionSfxStudio } from './components/MotionSfxStudio';
import { MediaPipelineWorkbench } from './components/MediaPipelineWorkbench';
import { BeatTablesPlaybook } from './components/BeatTablesPlaybook';

type TabKey = 'styles' | 'motion' | 'pipeline' | 'playbook';

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('styles');
  const [assets, setAssets] = useState<AssetsPayload | null>(null);
  const [mediaFiles, setMediaFiles] = useState<WorkspaceMediaEntry[]>([]);
  const [renderedShorts, setRenderedShorts] = useState<ShortsManifest[]>([]);
  const [beatTables, setBeatTables] = useState<BeatTableFile[]>([]);
  const [docs, setDocs] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkspaceMedia = useCallback(async () => {
    const res = await fetch('/api/workspace-media');
    if (!res.ok) throw new Error('Failed to load workspace media');
    const data = await res.json();
    setMediaFiles(data.mediaFiles || []);
    setRenderedShorts(data.renderedShorts || []);
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [assetsRes, mediaRes, tablesRes, docsRes] = await Promise.all([
          fetch('/api/assets'),
          fetch('/api/workspace-media'),
          fetch('/api/beat-tables'),
          fetch('/api/docs'),
        ]);
        if (!assetsRes.ok || !mediaRes.ok || !tablesRes.ok || !docsRes.ok) {
          throw new Error('Failed to load workspace data from backend.');
        }
        const [assetsJson, mediaJson, tablesJson, docsJson] = await Promise.all([
          assetsRes.json(),
          mediaRes.json(),
          tablesRes.json(),
          docsRes.json(),
        ]);
        if (!active) return;
        setAssets(assetsJson);
        setMediaFiles(mediaJson.mediaFiles || []);
        setRenderedShorts(mediaJson.renderedShorts || []);
        setBeatTables(tablesJson.tables || []);
        setDocs(docsJson.docs || []);
      } catch (err) {
        if (active) setError((err as Error).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveBeatTable = async (fileName: string, content: string) => {
    const res = await fetch(`/api/beat-tables/${encodeURIComponent(fileName)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) throw new Error('Failed to save beat table');
    setBeatTables((prev) =>
      prev.map((t) => (t.fileName === fileName ? { ...t, content } : t)),
    );
  };

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'styles', label: 'Style Directions', icon: <Layers className="w-4 h-4" /> },
    { key: 'motion', label: 'Motion, SFX & B-Rolls', icon: <PlayCircle className="w-4 h-4" /> },
    { key: 'pipeline', label: 'FFmpeg Pipeline', icon: <Scissors className="w-4 h-4" /> },
    { key: 'playbook', label: 'Beat Tables & Playbook', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen studio-grid-bg">
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-[#FF5500]" />
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#11151C]">
              AI Video Edit Studio
            </h1>
          </div>

          <nav className="flex items-center gap-1.5 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                  tab === item.key
                    ? 'bg-[#11151C] text-white'
                    : 'text-[#646B78] hover:text-[#11151C] hover:bg-[#F3F4F7]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-sm text-[#646B78]">
            <Loader2 className="w-6 h-6 animate-spin text-[#FF5500]" />
            <span>Scanning surviving style assets and media pipeline...</span>
          </div>
        ) : error ? (
          <div className="bg-white rounded-2xl p-6 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        ) : (
          <>
            {tab === 'styles' && assets && <StyleStudio assets={assets} />}
            {tab === 'motion' && assets && <MotionSfxStudio assets={assets} />}
            {tab === 'pipeline' && (
              <MediaPipelineWorkbench
                mediaFiles={mediaFiles}
                renderedShorts={renderedShorts}
                onRefreshWorkspace={loadWorkspaceMedia}
              />
            )}
            {tab === 'playbook' && (
              <BeatTablesPlaybook
                beatTables={beatTables}
                docs={docs}
                onSaveBeatTable={handleSaveBeatTable}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default App;
