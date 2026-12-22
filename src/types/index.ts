import {
  DEFAULT_NATURAL_SPEAKING_SETTINGS,
  NaturalSpeakingSettings,
  SpeakingProfileConfig,
  SpeakingProfileId,
} from '@/services/naturalSpeaking';

export type {
  NaturalSpeakingSettings,
  SpeakingProfileConfig,
  SpeakingProfileId,
};

export type DashboardTab =
  | 'controls'
  | 'speaking'
  | 'editor'
  | 'appearance'
  | 'window'
  | 'shortcuts'
  | 'about';

export type ShortcutAction =
  | 'togglePlay'
  | 'speedUp'
  | 'speedDown'
  | 'toggleHud'
  | 'restart'
  | 'exitEditMode';

export interface ScriptDocument {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  createdAt: number;
}

export interface OverlayPosition {
  x: number;
  y: number;
}

export interface ShortcutBindings {
  togglePlay: string;
  speedUp: string;
  speedDown: string;
  toggleHud: string;
  restart: string;
  exitEditMode: string;
}

export interface GlanceSettings {
  activeScriptId: string | null;
  speedMultiplier: number;
  baseSpeedPxPerSec: number;
  separatorText: string;

  leftBufferWidth: number;
  rightBufferWidth: number;
  featherWidth: number;
  showRegionDividers: boolean;
  showCenterHighlight: boolean;

  fontSize: number;
  fontFamily: string;
  fontWeight: number;
  textColor: string;
  bufferOpacity: number;
  overlayOpacity: number;
  overlayTint: string;
  letterSpacing: number;
  lineHeight: number;
  borderRadius: number;

  overlayWidth: number;
  overlayHeight: number;
  alwaysOnTop: boolean;
  clickThrough: boolean;
  overlayVisible: boolean;
  hudVisible: boolean;
  savedPosition: OverlayPosition | null;

  enableGlobalShortcuts: boolean;
  shortcuts: ShortcutBindings;

  naturalSpeaking: NaturalSpeakingSettings;
}

export interface PlaybackState {
  isPlaying: boolean;
  restartToken: number;
}

export type SupportLevel = 'supported' | 'partial' | 'limited' | 'unsupported';

export interface CapabilityDetail {
  level: SupportLevel;
  note: string;
}

export interface RuntimeCapabilities {
  platform: string;
  sessionType: 'wayland' | 'x11' | 'unknown';
  desktop: string;
  ozoneBackend: 'wayland' | 'x11' | 'auto' | 'browser';
  isElectron: boolean;
  electronVersion?: string;
  chromeVersion?: string;
  transparentWindow: CapabilityDetail;
  alwaysOnTop: CapabilityDetail;
  repositionAndSave: CapabilityDetail;
  clickThrough: CapabilityDetail;
  globalShortcuts: CapabilityDetail;
  dragMove: CapabilityDetail;
  recommendations: string[];
}

export interface PersistedState {
  settings: GlanceSettings;
  scripts: ScriptDocument[];
  playback: PlaybackState;
  capabilities: RuntimeCapabilities;
}

export interface ExportScriptResult {
  saved: boolean;
  path?: string;
}

export interface ImportScriptResult {
  imported: boolean;
  title?: string;
  content?: string;
}

export const FONT_FAMILY_OPTIONS = [
  { label: 'Inter (Default)', value: "'Inter', 'Ubuntu', 'Cantarell', system-ui, sans-serif" },
  { label: 'Ubuntu Sans', value: "'Ubuntu', 'Cantarell', system-ui, sans-serif" },
  { label: 'System UI', value: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
  { label: 'Liberation Serif', value: "'Liberation Serif', Georgia, Cambria, serif" },
  { label: 'Ubuntu Mono', value: "'Ubuntu Mono', 'JetBrains Mono', ui-monospace, monospace" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', 'Ubuntu Mono', ui-monospace, monospace" },
] as const;

export const TEXT_COLOR_PRESETS = [
  { label: 'Pure White', value: '#f8fafc' },
  { label: 'Soft Pearl', value: '#e2e8f0' },
  { label: 'Warm Cream', value: '#fef3c7' },
  { label: 'Soft Violet', value: '#ddd6fe' },
  { label: 'Mint Crisp', value: '#d1fae5' },
  { label: 'Sky Light', value: '#e0f2fe' },
] as const;

export const DEFAULT_SCRIPT_TEXT =
  "Hi, I'm Pavan. Welcome to Glance, your minimal desktop teleprompter built for Ubuntu. Notice how the very first character starts right inside the Main Reading Region, keeping the left buffer empty until you begin speaking.\n\nAs you read, commas add gentle pauses; semicolons give slightly longer beats, and full stops let ideas land naturally. Between paragraphs, Glance takes a smooth breathing gap without abrupt stops or jitter.";

export const DEFAULT_SCRIPTS: ScriptDocument[] = [
  {
    id: 'welcome-script',
    title: 'Welcome — Natural Speaking Demo',
    content: DEFAULT_SCRIPT_TEXT,
    createdAt: 1735000000000,
    updatedAt: 1735000000000,
  },
  {
    id: 'product-demo-script',
    title: 'Product Demo Opening',
    content:
      'Hi everyone, thanks for joining today. Over the next three minutes, I am going to walk through the latest update and show you how it cuts setup time in half.\n\nFirst, look at the floating overlay positioned right beneath the webcam. Because everything stays in a single continuous track, delivery feels conversational and calm instead of robotic. Next, I will switch over to the live workspace so you can see the new controls in action.',
    createdAt: 1735000001000,
    updatedAt: 1735000001000,
  },
];

export const DEFAULT_SHORTCUTS: ShortcutBindings = {
  togglePlay: 'Space',
  speedUp: 'ArrowUp',
  speedDown: 'ArrowDown',
  toggleHud: 'Ctrl+H',
  restart: 'Ctrl+R',
  exitEditMode: 'Escape',
};

export const DEFAULT_SETTINGS: GlanceSettings = {
  activeScriptId: 'welcome-script',
  speedMultiplier: 1.0,
  baseSpeedPxPerSec: 92,
  separatorText: '   •   ',

  leftBufferWidth: 25,
  rightBufferWidth: 25,
  featherWidth: 7,
  showRegionDividers: true,
  showCenterHighlight: true,

  fontSize: 24,
  fontFamily: FONT_FAMILY_OPTIONS[0].value,
  fontWeight: 600,
  textColor: '#f8fafc',
  bufferOpacity: 0.42,
  overlayOpacity: 0.72,
  overlayTint: '#14101f',
  letterSpacing: 0.2,
  lineHeight: 1.35,
  borderRadius: 18,

  overlayWidth: 920,
  overlayHeight: 92,
  alwaysOnTop: true,
  clickThrough: false,
  overlayVisible: true,
  hudVisible: true,
  savedPosition: null,

  enableGlobalShortcuts: false,
  shortcuts: DEFAULT_SHORTCUTS,

  naturalSpeaking: DEFAULT_NATURAL_SPEAKING_SETTINGS,
};

export const DEFAULT_PLAYBACK: PlaybackState = {
  isPlaying: true,
  restartToken: 0,
};

export const BROWSER_FALLBACK_CAPABILITIES: RuntimeCapabilities = {
  platform: 'web',
  sessionType: 'unknown',
  desktop: 'Browser Preview',
  ozoneBackend: 'browser',
  isElectron: false,
  transparentWindow: {
    level: 'limited',
    note: 'Preview runs in a standard browser tab. Launch via Electron for a true transparent desktop overlay.',
  },
  alwaysOnTop: {
    level: 'unsupported',
    note: 'Requires Electron desktop runtime.',
  },
  repositionAndSave: {
    level: 'unsupported',
    note: 'Requires Electron desktop runtime.',
  },
  clickThrough: {
    level: 'unsupported',
    note: 'Requires Electron desktop runtime.',
  },
  globalShortcuts: {
    level: 'partial',
    note: 'Window-focused shortcuts work inside the preview. System-wide shortcuts require Electron.',
  },
  dragMove: {
    level: 'unsupported',
    note: 'Requires Electron frameless overlay window.',
  },
  recommendations: [
    'Run `npm run dev` or launch the packaged Glance AppImage/.deb on Ubuntu 24.04 for full floating overlay support.',
  ],
};

export interface GlanceAPI {
  getInitialState: () => Promise<PersistedState>;
  updateSettings: (partial: Partial<GlanceSettings>) => Promise<GlanceSettings>;
  updatePlayback: (partial: Partial<PlaybackState>) => Promise<PlaybackState>;
  restartPlayback: () => Promise<PlaybackState>;
  saveScripts: (scripts: ScriptDocument[]) => Promise<ScriptDocument[]>;
  importScriptFile: () => Promise<ImportScriptResult>;
  exportScriptFile: (title: string, content: string) => Promise<ExportScriptResult>;
  setOverlayVisible: (visible: boolean) => Promise<boolean>;
  toggleOverlayVisibility: () => Promise<boolean>;
  saveOverlayPosition: () => Promise<OverlayPosition | null>;
  resetOverlayPosition: () => Promise<OverlayPosition | null>;
  getCapabilities: () => Promise<RuntimeCapabilities>;
  windowAction: (windowName: 'dashboard' | 'overlay', action: 'minimize' | 'maximize' | 'close') => void;
  openDashboard: (tab?: DashboardTab) => void;
  onSettingsChanged: (cb: (settings: GlanceSettings) => void) => () => void;
  onScriptsChanged: (cb: (scripts: ScriptDocument[]) => void) => () => void;
  onPlaybackChanged: (cb: (playback: PlaybackState) => void) => () => void;
  onShortcutTriggered: (cb: (action: ShortcutAction) => void) => () => void;
  onNavigateTab: (cb: (tab: DashboardTab) => void) => () => void;
}
