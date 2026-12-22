import React, { useMemo } from 'react';
import {
  Check,
  Download,
  FilePlus2,
  FileText,
  Trash2,
  Upload,
} from 'lucide-react';
import { ScriptDocument } from '@/types';
import { computeScriptStats, createScriptDocument } from '@/services/scriptStorage';

interface ScriptEditorProps {
  scripts: ScriptDocument[];
  activeScriptId: string | null;
  saveStatus: 'saved' | 'saving';
  onSelectScript: (id: string) => void;
  onUpdateScripts: (next: ScriptDocument[], nextActiveId?: string) => void;
  onImportScript: () => void;
  onExportScript: (script: ScriptDocument) => void;
}

export const ScriptEditor: React.FC<ScriptEditorProps> = ({
  scripts,
  activeScriptId,
  saveStatus,
  onSelectScript,
  onUpdateScripts,
  onImportScript,
  onExportScript,
}) => {
  const activeScript = useMemo(
    () => scripts.find((s) => s.id === activeScriptId) ?? scripts[0] ?? null,
    [scripts, activeScriptId]
  );

  const stats = useMemo(
    () => computeScriptStats(activeScript?.content ?? ''),
    [activeScript?.content]
  );

  const handleCreate = () => {
    const doc = createScriptDocument(`Script ${scripts.length + 1}`, '');
    onUpdateScripts([doc, ...scripts], doc.id);
  };

  const handleDelete = (id: string) => {
    if (scripts.length <= 1) return;
    const remaining = scripts.filter((s) => s.id !== id);
    const nextActive = activeScript?.id === id ? remaining[0]?.id : activeScript?.id;
    onUpdateScripts(remaining, nextActive);
  };

  const handleTitleChange = (title: string) => {
    if (!activeScript) return;
    const updated = scripts.map((s) =>
      s.id === activeScript.id ? { ...s, title, updatedAt: Date.now() } : s
    );
    onUpdateScripts(updated);
  };

  const handleContentChange = (content: string) => {
    if (!activeScript) return;
    const updated = scripts.map((s) =>
      s.id === activeScript.id ? { ...s, content, updatedAt: Date.now() } : s
    );
    onUpdateScripts(updated);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-4 h-full min-h-0">
      {/* Script Library Sidebar */}
      <div className="flex flex-col gap-2.5 min-h-0 rounded-xl bg-obsidian-950/60 border border-white/[0.08] p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Saved Scripts
          </span>
          <button
            type="button"
            onClick={handleCreate}
            title="New Script"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-accent-600/20 hover:bg-accent-600/35 text-accent-300 border border-accent-500/30 text-[11px] font-medium transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto glance-scroll flex flex-col gap-1.5 pr-0.5">
          {scripts.map((script) => {
            const isActive = script.id === activeScript?.id;
            const sStats = computeScriptStats(script.content);
            return (
              <div
                key={script.id}
                onClick={() => onSelectScript(script.id)}
                className={`group rounded-lg px-2.5 py-2 cursor-pointer border transition-colors ${
                  isActive
                    ? 'bg-accent-600/20 border-accent-500/45 text-white'
                    : 'bg-obsidian-800/45 border-transparent hover:bg-obsidian-800 hover:border-white/10 text-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FileText
                      className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-accent-400' : 'text-slate-500'}`}
                    />
                    <span className="text-xs font-medium truncate">
                      {script.title || 'Untitled Script'}
                    </span>
                  </div>
                  {scripts.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(script.id);
                      }}
                      title="Delete script"
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400 transition-opacity shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500 pl-5">
                  <span>{sStats.words} words</span>
                  <span>{sStats.readTimeLabel}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="pt-2 border-t border-white/[0.08] flex gap-1.5">
          <button
            type="button"
            onClick={onImportScript}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/10 transition-colors"
          >
            <Upload className="w-3 h-3" />
            Open
          </button>
          <button
            type="button"
            onClick={() => activeScript && onExportScript(activeScript)}
            disabled={!activeScript}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 border border-white/10 transition-colors disabled:opacity-40"
          >
            <Download className="w-3 h-3" />
            Export
          </button>
        </div>
      </div>

      {/* Main Editor */}
      <div className="flex flex-col gap-3 min-h-0">
        <div className="flex items-center gap-3">
          <input
            type="text"
            value={activeScript?.title ?? ''}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Script title..."
            className="flex-1 rounded-lg bg-obsidian-800/80 border border-white/[0.09] focus:border-accent-500/70 focus:outline-none px-3 py-2 text-sm font-semibold text-white placeholder-slate-500 transition-colors"
          />
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 px-2.5 py-1.5 rounded-lg bg-obsidian-950/60 border border-white/[0.07] shrink-0">
            <Check className={`w-3.5 h-3.5 ${saveStatus === 'saved' ? 'text-emerald-400' : 'text-amber-400'}`} />
            {saveStatus === 'saved' ? 'Saved locally' : 'Saving...'}
          </span>
        </div>

        <textarea
          value={activeScript?.content ?? ''}
          onChange={(e) => handleContentChange(e.target.value)}
          placeholder="Paste or type your teleprompter script here. Changes sync instantly to the floating overlay and auto-save locally..."
          className="flex-1 min-h-[260px] w-full resize-none rounded-xl bg-obsidian-950/70 border border-white/[0.09] focus:border-accent-500/60 focus:outline-none p-4 text-sm leading-relaxed text-slate-100 placeholder-slate-500 glance-scroll select-text transition-colors"
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-1">
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span>{stats.words} words</span>
            <span>{stats.characters} chars</span>
            <span>~{stats.readTimeLabel} @ 140 wpm</span>
          </div>
          <span>Line breaks are smoothed automatically into one continuous track.</span>
        </div>
      </div>
    </div>
  );
};
