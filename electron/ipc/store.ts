import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import {
  GlanceSettings,
  ScriptDocument,
  sanitizeScripts,
  sanitizeSettingsPatch,
} from './validators';

export const DEFAULT_SCRIPT_TEXT =
  "Hi, I'm Pavan. Welcome to Glance, your minimal desktop teleprompter built for Ubuntu. Notice how the very first character starts right inside the Main Reading Region, keeping the left buffer empty until you begin speaking.\n\nAs you read, commas add gentle pauses; semicolons give slightly longer beats, and full stops let ideas land naturally. Between paragraphs, Glance takes a smooth breathing gap without abrupt stops or jitter.";

export const INITIAL_SCRIPTS: ScriptDocument[] = [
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

export const INITIAL_SETTINGS: GlanceSettings = {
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
  fontFamily: "'Inter', 'Ubuntu', 'Cantarell', system-ui, sans-serif",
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
  shortcuts: {
    togglePlay: 'Space',
    speedUp: 'ArrowUp',
    speedDown: 'ArrowDown',
    toggleHud: 'Ctrl+H',
    restart: 'Ctrl+R',
    exitEditMode: 'Escape',
  },

  naturalSpeaking: {
    enabled: true,
    smoothTransitions: true,
    activeProfile: 'conversational',
    profiles: {
      relaxed: {
        id: 'relaxed',
        label: 'Relaxed',
        description: 'Calm delivery with generous breathing room between thoughts.',
        speedMultiplier: 0.75,
        commaPauseMs: 360,
        semicolonPauseMs: 560,
        fullStopPauseMs: 850,
        paragraphPauseMs: 1450,
        decelZonePx: 92,
        accelZonePx: 72,
      },
      conversational: {
        id: 'conversational',
        label: 'Conversational',
        description: 'Balanced natural cadence suited for demos, Looms, and talks.',
        speedMultiplier: 1.0,
        commaPauseMs: 210,
        semicolonPauseMs: 360,
        fullStopPauseMs: 540,
        paragraphPauseMs: 950,
        decelZonePx: 72,
        accelZonePx: 58,
      },
      energetic: {
        id: 'energetic',
        label: 'Energetic',
        description: 'Brisk, upbeat pace with crisp micro-pauses.',
        speedMultiplier: 1.35,
        commaPauseMs: 110,
        semicolonPauseMs: 190,
        fullStopPauseMs: 290,
        paragraphPauseMs: 520,
        decelZonePx: 52,
        accelZonePx: 42,
      },
    },
  },
};

interface StoredPayload {
  version: number;
  settings: GlanceSettings;
  scripts: ScriptDocument[];
}

export class LocalStore {
  private readonly filePath: string;
  private data: StoredPayload;
  private writeTimer: NodeJS.Timeout | null = null;

  constructor() {
    const userDir = app.getPath('userData');
    this.filePath = path.join(userDir, 'glance-state.json');
    this.data = this.load();
  }

  private load(): StoredPayload {
    try {
      if (!fs.existsSync(this.filePath)) {
        return {
          version: 1,
          settings: { ...INITIAL_SETTINGS, shortcuts: { ...INITIAL_SETTINGS.shortcuts } },
          scripts: [...INITIAL_SCRIPTS],
        };
      }
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as Partial<StoredPayload>;
      const patch = sanitizeSettingsPatch(raw.settings, INITIAL_SETTINGS);
      const scripts = sanitizeScripts(raw.scripts);
      return {
        version: 1,
        settings: {
          ...INITIAL_SETTINGS,
          ...patch,
          shortcuts: {
            ...INITIAL_SETTINGS.shortcuts,
            ...(patch.shortcuts ?? {}),
          },
          naturalSpeaking: patch.naturalSpeaking ?? INITIAL_SETTINGS.naturalSpeaking,
        },
        scripts: scripts && scripts.length > 0 ? scripts : [...INITIAL_SCRIPTS],
      };
    } catch {
      return {
        version: 1,
        settings: { ...INITIAL_SETTINGS, shortcuts: { ...INITIAL_SETTINGS.shortcuts } },
        scripts: [...INITIAL_SCRIPTS],
      };
    }
  }

  private schedulePersist(): void {
    if (this.writeTimer) clearTimeout(this.writeTimer);
    this.writeTimer = setTimeout(() => {
      this.flushSync();
    }, 180);
  }

  public flushSync(): void {
    if (this.writeTimer) {
      clearTimeout(this.writeTimer);
      this.writeTimer = null;
    }
    try {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
      fs.renameSync(tmpPath, this.filePath);
    } catch (err) {
      console.error('[Glance] Failed to persist state:', err);
    }
  }

  public getSettings(): GlanceSettings {
    return this.data.settings;
  }

  public updateSettings(patch: Partial<GlanceSettings>): GlanceSettings {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
      shortcuts: patch.shortcuts
        ? { ...this.data.settings.shortcuts, ...patch.shortcuts }
        : this.data.settings.shortcuts,
      naturalSpeaking: patch.naturalSpeaking ?? this.data.settings.naturalSpeaking,
    };
    this.schedulePersist();
    return this.data.settings;
  }

  public getScripts(): ScriptDocument[] {
    return this.data.scripts;
  }

  public setScripts(scripts: ScriptDocument[]): ScriptDocument[] {
    this.data.scripts = scripts;
    this.schedulePersist();
    return this.data.scripts;
  }
}
