import {
  BROWSER_FALLBACK_CAPABILITIES,
  DashboardTab,
  DEFAULT_PLAYBACK,
  DEFAULT_SCRIPTS,
  DEFAULT_SETTINGS,
  GlanceAPI,
  GlanceSettings,
  PlaybackState,
  ScriptDocument,
  ShortcutAction,
} from '@/types';

declare global {
  interface Window {
    glanceAPI?: GlanceAPI;
  }
}

const STORAGE_KEYS = {
  settings: 'glance.browser.settings.v1',
  scripts: 'glance.browser.scripts.v1',
  playback: 'glance.browser.playback.v1',
};

const channel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('glance-sync') : null;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted preview mode
  }
}

function createBrowserFallbackAPI(): GlanceAPI {
  const settingsListeners = new Set<(s: GlanceSettings) => void>();
  const scriptsListeners = new Set<(s: ScriptDocument[]) => void>();
  const playbackListeners = new Set<(p: PlaybackState) => void>();
  const shortcutListeners = new Set<(a: ShortcutAction) => void>();
  const navListeners = new Set<(t: DashboardTab) => void>();

  const rawSaved = readJson<Partial<GlanceSettings>>(STORAGE_KEYS.settings, {});
  let settings: GlanceSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSaved,
    shortcuts: {
      ...DEFAULT_SETTINGS.shortcuts,
      ...(rawSaved.shortcuts ?? {}),
    },
    naturalSpeaking: rawSaved.naturalSpeaking
      ? {
          ...DEFAULT_SETTINGS.naturalSpeaking,
          ...rawSaved.naturalSpeaking,
          profiles: {
            relaxed: {
              ...DEFAULT_SETTINGS.naturalSpeaking.profiles.relaxed,
              ...(rawSaved.naturalSpeaking.profiles?.relaxed ?? {}),
            },
            conversational: {
              ...DEFAULT_SETTINGS.naturalSpeaking.profiles.conversational,
              ...(rawSaved.naturalSpeaking.profiles?.conversational ?? {}),
            },
            energetic: {
              ...DEFAULT_SETTINGS.naturalSpeaking.profiles.energetic,
              ...(rawSaved.naturalSpeaking.profiles?.energetic ?? {}),
            },
          },
        }
      : DEFAULT_SETTINGS.naturalSpeaking,
  };
  let scripts: ScriptDocument[] = readJson<ScriptDocument[]>(STORAGE_KEYS.scripts, DEFAULT_SCRIPTS);
  if (!Array.isArray(scripts) || scripts.length === 0) scripts = [...DEFAULT_SCRIPTS];
  let playback: PlaybackState = readJson<PlaybackState>(STORAGE_KEYS.playback, DEFAULT_PLAYBACK);

  const emitSettings = (next: GlanceSettings) => {
    settingsListeners.forEach((cb) => cb(next));
  };
  const emitScripts = (next: ScriptDocument[]) => {
    scriptsListeners.forEach((cb) => cb(next));
  };
  const emitPlayback = (next: PlaybackState) => {
    playbackListeners.forEach((cb) => cb(next));
  };

  if (channel) {
    channel.onmessage = (event) => {
      const msg = event.data as { type?: string; payload?: unknown };
      if (!msg?.type) return;
      if (msg.type === 'settings') {
        settings = msg.payload as GlanceSettings;
        emitSettings(settings);
      } else if (msg.type === 'scripts') {
        scripts = msg.payload as ScriptDocument[];
        emitScripts(scripts);
      } else if (msg.type === 'playback') {
        playback = msg.payload as PlaybackState;
        emitPlayback(playback);
      } else if (msg.type === 'navigate') {
        navListeners.forEach((cb) => cb(msg.payload as DashboardTab));
      }
    };
  }

  return {
    getInitialState: async () => ({
      settings,
      scripts,
      playback,
      capabilities: BROWSER_FALLBACK_CAPABILITIES,
    }),
    updateSettings: async (partial) => {
      settings = {
        ...settings,
        ...partial,
        shortcuts: partial.shortcuts ? { ...settings.shortcuts, ...partial.shortcuts } : settings.shortcuts,
        naturalSpeaking: partial.naturalSpeaking ?? settings.naturalSpeaking,
      };
      writeJson(STORAGE_KEYS.settings, settings);
      channel?.postMessage({ type: 'settings', payload: settings });
      emitSettings(settings);
      return settings;
    },
    updatePlayback: async (partial) => {
      playback = { ...playback, ...partial };
      writeJson(STORAGE_KEYS.playback, playback);
      channel?.postMessage({ type: 'playback', payload: playback });
      emitPlayback(playback);
      return playback;
    },
    restartPlayback: async () => {
      playback = { ...playback, restartToken: playback.restartToken + 1 };
      writeJson(STORAGE_KEYS.playback, playback);
      channel?.postMessage({ type: 'playback', payload: playback });
      emitPlayback(playback);
      return playback;
    },
    saveScripts: async (next) => {
      scripts = next;
      writeJson(STORAGE_KEYS.scripts, scripts);
      channel?.postMessage({ type: 'scripts', payload: scripts });
      emitScripts(scripts);
      return scripts;
    },
    importScriptFile: async () => ({ imported: false }),
    exportScriptFile: async (title, content) => {
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[^a-zA-Z0-9._ -]/g, '_') || 'script'}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      return { saved: true };
    },
    setOverlayVisible: async (visible) => {
      settings = { ...settings, overlayVisible: visible };
      writeJson(STORAGE_KEYS.settings, settings);
      emitSettings(settings);
      return visible;
    },
    toggleOverlayVisibility: async () => {
      const next = !settings.overlayVisible;
      settings = { ...settings, overlayVisible: next };
      writeJson(STORAGE_KEYS.settings, settings);
      emitSettings(settings);
      return next;
    },
    saveOverlayPosition: async () => settings.savedPosition,
    resetOverlayPosition: async () => null,
    getCapabilities: async () => BROWSER_FALLBACK_CAPABILITIES,
    windowAction: () => undefined,
    openDashboard: (tab) => {
      if (tab) {
        channel?.postMessage({ type: 'navigate', payload: tab });
        navListeners.forEach((cb) => cb(tab));
      }
    },
    onSettingsChanged: (cb) => {
      settingsListeners.add(cb);
      return () => settingsListeners.delete(cb);
    },
    onScriptsChanged: (cb) => {
      scriptsListeners.add(cb);
      return () => scriptsListeners.delete(cb);
    },
    onPlaybackChanged: (cb) => {
      playbackListeners.add(cb);
      return () => playbackListeners.delete(cb);
    },
    onShortcutTriggered: (cb) => {
      shortcutListeners.add(cb);
      return () => shortcutListeners.delete(cb);
    },
    onNavigateTab: (cb) => {
      navListeners.add(cb);
      return () => navListeners.delete(cb);
    },
  };
}

let cachedAPI: GlanceAPI | null = null;

export function getGlanceAPI(): GlanceAPI {
  if (window.glanceAPI) return window.glanceAPI;
  if (!cachedAPI) {
    cachedAPI = createBrowserFallbackAPI();
  }
  return cachedAPI;
}

export function isElectronRuntime(): boolean {
  return Boolean(window.glanceAPI);
}
