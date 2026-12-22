import { DEFAULT_SCRIPT_TEXT, ExportScriptResult, ImportScriptResult, ScriptDocument } from '@/types';
import { getGlanceAPI } from './platform';

export function createScriptDocument(title?: string, content?: string): ScriptDocument {
  const now = Date.now();
  return {
    id: `script-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: title?.trim() || 'Untitled Script',
    content: content ?? '',
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeScriptForMarquee(raw: string): string {
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  return collapsed.length > 0 ? collapsed : DEFAULT_SCRIPT_TEXT;
}

export function computeScriptStats(content: string, wordsPerMinute = 140) {
  const trimmed = content.trim();
  const words = trimmed.length === 0 ? 0 : trimmed.split(/\s+/).length;
  const characters = content.length;
  const seconds = Math.round((words / wordsPerMinute) * 60);
  const mins = Math.floor(seconds / 60);
  const remSecs = seconds % 60;
  return {
    words,
    characters,
    readTimeLabel: mins > 0 ? `${mins}m ${remSecs}s` : `${remSecs}s`,
  };
}

export const scriptStorage = {
  async saveAll(scripts: ScriptDocument[]): Promise<ScriptDocument[]> {
    return getGlanceAPI().saveScripts(scripts);
  },

  async importFromFile(): Promise<ImportScriptResult> {
    return getGlanceAPI().importScriptFile();
  },

  async exportToFile(title: string, content: string): Promise<ExportScriptResult> {
    return getGlanceAPI().exportScriptFile(title, content);
  },

  subscribe(cb: (scripts: ScriptDocument[]) => void): () => void {
    return getGlanceAPI().onScriptsChanged(cb);
  },
};
