import React, { useState } from 'react';
import { Save, Check, FileText, BookOpen } from 'lucide-react';
import type { BeatTableFile, DocItem } from '../types';

interface BeatTablesPlaybookProps {
  beatTables: BeatTableFile[];
  docs: DocItem[];
  onSaveBeatTable: (fileName: string, content: string) => Promise<void>;
}

interface ParsedRow {
  timestamp: string;
  narration: string;
  visual: string;
  treatment: string;
}

function parseMarkdownBeatTable(md: string): { title: string; rows: ParsedRow[] } {
  const lines = md.split('\n');
  const titleLine = lines.find((l) => l.startsWith('# ')) || '# Beat Table';
  const tableLines = lines.filter((l) => l.trim().startsWith('|'));
  const rows: ParsedRow[] = [];

  for (let i = 0; i < tableLines.length; i++) {
    const line = tableLines[i].trim();
    if (line.includes('---')) continue;
    const cols = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length >= 4) {
      // skip header row
      if (i === 0 && (cols[0].toLowerCase().includes('time') || cols[1].toLowerCase().includes('spoken') || cols[1].toLowerCase().includes('narration'))) {
        continue;
      }
      rows.push({
        timestamp: cols[0] || '',
        narration: cols[1] || '',
        visual: cols[2] || '',
        treatment: cols[3] || '',
      });
    }
  }
  return { title: titleLine.replace(/^#\s*/, ''), rows };
}

export const BeatTablesPlaybook: React.FC<BeatTablesPlaybookProps> = ({
  beatTables,
  docs,
  onSaveBeatTable,
}) => {
  const [selectedTable, setSelectedTable] = useState<string>(beatTables[0]?.fileName || '');
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(beatTables.map((t) => [t.fileName, t.content])),
  );
  const [rawMode, setRawMode] = useState<boolean>(false);
  const [savedFlag, setSavedFlag] = useState<boolean>(false);
  const [selectedDocId, setSelectedDocId] = useState<string>(docs[0]?.id || '');

  const currentContent = drafts[selectedTable] ?? beatTables.find((t) => t.fileName === selectedTable)?.content ?? '';
  const parsed = parseMarkdownBeatTable(currentContent);
  const activeDoc = docs.find((d) => d.id === selectedDocId);

  const handleSave = async () => {
    if (!selectedTable) return;
    await onSaveBeatTable(selectedTable, currentContent);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 1600);
  };

  return (
    <div className="space-y-8">
      {/* Beat Tables */}
      <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#FF5500]" />
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
                Timeline Beat Tables
              </h2>
              <p className="text-xs text-[#646B78]">
                {parsed.title}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTable}
              onChange={(e) => setSelectedTable(e.target.value)}
              className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#11151C]"
            >
              {beatTables.map((t) => (
                <option key={t.fileName} value={t.fileName}>
                  {t.fileName}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setRawMode((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-[#F3F4F7] hover:bg-slate-200/70 text-xs font-semibold text-[#11151C]"
            >
              {rawMode ? 'Table View' : 'Edit Markdown'}
            </button>

            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#11151C] hover:bg-slate-800 text-white text-xs font-semibold transition"
            >
              {savedFlag ? <Check className="w-3.5 h-3.5 text-[#059669]" /> : <Save className="w-3.5 h-3.5" />}
              <span>{savedFlag ? 'Saved' : 'Save'}</span>
            </button>
          </div>
        </div>

        {rawMode ? (
          <textarea
            value={currentContent}
            onChange={(e) =>
              setDrafts((prev) => ({ ...prev, [selectedTable]: e.target.value }))
            }
            rows={14}
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 font-mono-code text-xs text-[#11151C] focus:outline-none focus:border-[#FF5500]"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[#646B78] font-mono-label uppercase tracking-wider">
                  <th className="py-2.5 pr-4 w-28">Timestamp</th>
                  <th className="py-2.5 pr-4">Narration</th>
                  <th className="py-2.5 pr-4">Primary Visual</th>
                  <th className="py-2.5">On-Screen Text / Treatment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {parsed.rows.map((row, i) => (
                  <tr key={i} className="align-top hover:bg-[#F8FAFC]">
                    <td className="py-3 pr-4 font-mono-code font-semibold text-[#FF5500] whitespace-nowrap">
                      {row.timestamp}
                    </td>
                    <td className="py-3 pr-4 text-[#11151C] leading-relaxed">{row.narration}</td>
                    <td className="py-3 pr-4 text-[#646B78] leading-relaxed">{row.visual}</td>
                    <td className="py-3 text-[#11151C] font-medium leading-relaxed">{row.treatment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Playbook & Prompts */}
      <section className="bg-white rounded-2xl p-6 shadow-[0_16px_48px_rgba(17,21,28,0.06)] border border-slate-200/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#0055FF]" />
            <h2 className="text-xl font-extrabold tracking-tight text-[#11151C]">
              Playbook & Reference Prompts
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {docs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedDocId(doc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  selectedDocId === doc.id
                    ? 'bg-[#0055FF] text-white'
                    : 'bg-[#F3F4F7] text-[#646B78] hover:text-[#11151C]'
                }`}
              >
                {doc.title}
              </button>
            ))}
          </div>
        </div>

        {activeDoc && (
          <pre className="rounded-xl bg-[#F8FAFC] border border-slate-200/70 p-4 text-xs font-mono-code text-[#11151C] whitespace-pre-wrap max-h-[520px] overflow-auto leading-relaxed">
            {activeDoc.content}
          </pre>
        )}
      </section>
    </div>
  );
};
