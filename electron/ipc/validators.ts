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

export type SpeakingProfileId = 'relaxed' | 'conversational' | 'energetic';

export interface SpeakingProfileConfig {
  id: SpeakingProfileId;
  label: string;
  description: string;
  speedMultiplier: number;
  commaPauseMs: number;
  semicolonPauseMs: number;
  fullStopPauseMs: number;
  paragraphPauseMs: number;
  decelZonePx: number;
  accelZonePx: number;
}

export interface NaturalSpeakingSettings {
  enabled: boolean;
  smoothTransitions: boolean;
  activeProfile: SpeakingProfileId;
  profiles: Record<SpeakingProfileId, SpeakingProfileConfig>;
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

export interface ScriptDocument {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
  createdAt: number;
}

export interface PlaybackState {
  isPlaying: boolean;
  restartToken: number;
}

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const VALID_WEIGHTS = new Set([400, 500, 600, 700]);
const VALID_TABS = new Set(['controls', 'speaking', 'editor', 'appearance', 'window', 'shortcuts', 'about']);
const VALID_PROFILES = new Set<SpeakingProfileId>(['relaxed', 'conversational', 'energetic']);

function clampNumber(value: unknown, min: number, max: number): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.min(max, Math.max(min, value));
}

function safeString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.slice(0, maxLen);
}

function safeHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return HEX_COLOR_RE.test(value.trim()) ? value.trim() : undefined;
}

function safePosition(value: unknown): OverlayPosition | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const x = clampNumber(record.x, -10000, 10000);
  const y = clampNumber(record.y, -10000, 10000);
  if (x === undefined || y === undefined) return undefined;
  return { x: Math.round(x), y: Math.round(y) };
}

function safeShortcuts(value: unknown): Partial<ShortcutBindings> | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const result: Partial<ShortcutBindings> = {};
  const keys: (keyof ShortcutBindings)[] = [
    'togglePlay',
    'speedUp',
    'speedDown',
    'toggleHud',
    'restart',
    'exitEditMode',
  ];
  for (const key of keys) {
    const val = safeString(record[key], 40);
    if (val !== undefined && val.trim().length > 0) {
      result[key] = val.trim();
    }
  }
  return result;
}

export function sanitizeSettingsPatch(
  raw: unknown,
  current: GlanceSettings
): Partial<GlanceSettings> {
  if (typeof raw !== 'object' || raw === null) return {};
  const input = raw as Record<string, unknown>;
  const patch: Partial<GlanceSettings> = {};

  if (input.activeScriptId === null) {
    patch.activeScriptId = null;
  } else {
    const id = safeString(input.activeScriptId, 128);
    if (id !== undefined) patch.activeScriptId = id;
  }

  const speedMultiplier = clampNumber(input.speedMultiplier, 0.2, 4.0);
  if (speedMultiplier !== undefined) patch.speedMultiplier = Number(speedMultiplier.toFixed(2));

  const baseSpeed = clampNumber(input.baseSpeedPxPerSec, 30, 220);
  if (baseSpeed !== undefined) patch.baseSpeedPxPerSec = Math.round(baseSpeed);

  const separatorText = safeString(input.separatorText, 24);
  if (separatorText !== undefined) patch.separatorText = separatorText;

  let leftW = clampNumber(input.leftBufferWidth, 5, 42);
  let rightW = clampNumber(input.rightBufferWidth, 5, 42);
  if (leftW !== undefined || rightW !== undefined) {
    const nextLeft = leftW ?? current.leftBufferWidth;
    const nextRight = rightW ?? current.rightBufferWidth;
    const total = nextLeft + nextRight;
    if (total > 84) {
      if (leftW !== undefined && rightW === undefined) {
        leftW = Math.max(5, 84 - nextRight);
      } else if (rightW !== undefined && leftW === undefined) {
        rightW = Math.max(5, 84 - nextLeft);
      } else {
        const scale = 84 / total;
        leftW = Math.max(5, nextLeft * scale);
        rightW = Math.max(5, nextRight * scale);
      }
    }
    if (leftW !== undefined) patch.leftBufferWidth = Math.round(leftW);
    if (rightW !== undefined) patch.rightBufferWidth = Math.round(rightW);
  }

  const featherWidth = clampNumber(input.featherWidth, 1, 18);
  if (featherWidth !== undefined) patch.featherWidth = Number(featherWidth.toFixed(1));

  if (typeof input.showRegionDividers === 'boolean') {
    patch.showRegionDividers = input.showRegionDividers;
  }
  if (typeof input.showCenterHighlight === 'boolean') {
    patch.showCenterHighlight = input.showCenterHighlight;
  }

  const fontSize = clampNumber(input.fontSize, 14, 72);
  if (fontSize !== undefined) patch.fontSize = Math.round(fontSize);

  const fontFamily = safeString(input.fontFamily, 200);
  if (fontFamily !== undefined && !/[;{}]/.test(fontFamily)) {
    patch.fontFamily = fontFamily;
  }

  if (typeof input.fontWeight === 'number' && VALID_WEIGHTS.has(input.fontWeight)) {
    patch.fontWeight = input.fontWeight;
  }

  const textColor = safeHexColor(input.textColor);
  if (textColor !== undefined) patch.textColor = textColor;

  const bufferOpacity = clampNumber(input.bufferOpacity, 0.05, 0.9);
  if (bufferOpacity !== undefined) patch.bufferOpacity = Number(bufferOpacity.toFixed(2));

  const overlayOpacity = clampNumber(input.overlayOpacity, 0, 0.95);
  if (overlayOpacity !== undefined) patch.overlayOpacity = Number(overlayOpacity.toFixed(2));

  const overlayTint = safeHexColor(input.overlayTint);
  if (overlayTint !== undefined) patch.overlayTint = overlayTint;

  const letterSpacing = clampNumber(input.letterSpacing, -1, 12);
  if (letterSpacing !== undefined) patch.letterSpacing = Number(letterSpacing.toFixed(1));

  const lineHeight = clampNumber(input.lineHeight, 1.0, 2.2);
  if (lineHeight !== undefined) patch.lineHeight = Number(lineHeight.toFixed(2));

  const borderRadius = clampNumber(input.borderRadius, 0, 40);
  if (borderRadius !== undefined) patch.borderRadius = Math.round(borderRadius);

  const overlayWidth = clampNumber(input.overlayWidth, 320, 2400);
  if (overlayWidth !== undefined) patch.overlayWidth = Math.round(overlayWidth);

  const overlayHeight = clampNumber(input.overlayHeight, 56, 360);
  if (overlayHeight !== undefined) patch.overlayHeight = Math.round(overlayHeight);

  if (typeof input.alwaysOnTop === 'boolean') patch.alwaysOnTop = input.alwaysOnTop;
  if (typeof input.clickThrough === 'boolean') patch.clickThrough = input.clickThrough;
  if (typeof input.overlayVisible === 'boolean') patch.overlayVisible = input.overlayVisible;
  if (typeof input.hudVisible === 'boolean') patch.hudVisible = input.hudVisible;

  const savedPosition = safePosition(input.savedPosition);
  if (savedPosition !== undefined) patch.savedPosition = savedPosition;

  if (typeof input.enableGlobalShortcuts === 'boolean') {
    patch.enableGlobalShortcuts = input.enableGlobalShortcuts;
  }

  const shortcutPatch = safeShortcuts(input.shortcuts);
  if (shortcutPatch) {
    patch.shortcuts = { ...current.shortcuts, ...shortcutPatch };
  }

  const naturalPatch = safeNaturalSpeaking(input.naturalSpeaking, current.naturalSpeaking);
  if (naturalPatch) {
    patch.naturalSpeaking = naturalPatch;
  }

  return patch;
}

function safeNaturalSpeaking(
  raw: unknown,
  current: NaturalSpeakingSettings
): NaturalSpeakingSettings | undefined {
  if (typeof raw !== 'object' || raw === null) return undefined;
  const input = raw as Record<string, unknown>;
  const enabled = typeof input.enabled === 'boolean' ? input.enabled : current.enabled;
  const smoothTransitions =
    typeof input.smoothTransitions === 'boolean'
      ? input.smoothTransitions
      : current.smoothTransitions;
  const activeProfile =
    typeof input.activeProfile === 'string' && VALID_PROFILES.has(input.activeProfile as SpeakingProfileId)
      ? (input.activeProfile as SpeakingProfileId)
      : current.activeProfile;

  const profiles: Record<SpeakingProfileId, SpeakingProfileConfig> = {
    relaxed: { ...current.profiles.relaxed },
    conversational: { ...current.profiles.conversational },
    energetic: { ...current.profiles.energetic },
  };

  if (typeof input.profiles === 'object' && input.profiles !== null) {
    const rawProfiles = input.profiles as Record<string, unknown>;
    for (const id of ['relaxed', 'conversational', 'energetic'] as SpeakingProfileId[]) {
      const rp = rawProfiles[id];
      if (typeof rp !== 'object' || rp === null) continue;
      const rec = rp as Record<string, unknown>;
      const base = profiles[id];
      profiles[id] = {
        id,
        label: safeString(rec.label, 32)?.trim() || base.label,
        description: safeString(rec.description, 160)?.trim() || base.description,
        speedMultiplier: clampNumber(rec.speedMultiplier, 0.3, 3.0) ?? base.speedMultiplier,
        commaPauseMs: Math.round(clampNumber(rec.commaPauseMs, 0, 1500) ?? base.commaPauseMs),
        semicolonPauseMs: Math.round(
          clampNumber(rec.semicolonPauseMs, 0, 2000) ?? base.semicolonPauseMs
        ),
        fullStopPauseMs: Math.round(
          clampNumber(rec.fullStopPauseMs, 0, 3000) ?? base.fullStopPauseMs
        ),
        paragraphPauseMs: Math.round(
          clampNumber(rec.paragraphPauseMs, 0, 4500) ?? base.paragraphPauseMs
        ),
        decelZonePx: Math.round(clampNumber(rec.decelZonePx, 16, 180) ?? base.decelZonePx),
        accelZonePx: Math.round(clampNumber(rec.accelZonePx, 16, 160) ?? base.accelZonePx),
      };
    }
  }

  return {
    enabled,
    smoothTransitions,
    activeProfile,
    profiles,
  };
}

export function sanitizeScripts(raw: unknown): ScriptDocument[] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned: ScriptDocument[] = [];
  for (const item of raw.slice(0, 100)) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as Record<string, unknown>;
    const id = safeString(rec.id, 128);
    const title = safeString(rec.title, 180);
    const content = safeString(rec.content, 500_000);
    if (!id || title === undefined || content === undefined) continue;
    const now = Date.now();
    const createdAt = clampNumber(rec.createdAt, 0, now + 86_400_000) ?? now;
    const updatedAt = clampNumber(rec.updatedAt, 0, now + 86_400_000) ?? now;
    cleaned.push({ id, title, content, createdAt, updatedAt });
  }
  return cleaned;
}

export function sanitizePlaybackPatch(raw: unknown): Partial<PlaybackState> {
  if (typeof raw !== 'object' || raw === null) return {};
  const rec = raw as Record<string, unknown>;
  const patch: Partial<PlaybackState> = {};
  if (typeof rec.isPlaying === 'boolean') patch.isPlaying = rec.isPlaying;
  if (typeof rec.restartToken === 'number' && Number.isInteger(rec.restartToken) && rec.restartToken >= 0) {
    patch.restartToken = rec.restartToken;
  }
  return patch;
}

export function isValidWindowName(raw: unknown): raw is 'dashboard' | 'overlay' {
  return raw === 'dashboard' || raw === 'overlay';
}

export function isValidWindowAction(raw: unknown): raw is 'minimize' | 'maximize' | 'close' {
  return raw === 'minimize' || raw === 'maximize' || raw === 'close';
}

export function isValidTab(raw: unknown): raw is string {
  return typeof raw === 'string' && VALID_TABS.has(raw);
}

export function sanitizeExportText(title: unknown, content: unknown): { title: string; content: string } | null {
  const safeTitle = safeString(title, 180)?.trim();
  const safeContent = safeString(content, 500_000);
  if (!safeTitle || safeContent === undefined) return null;
  return { title: safeTitle, content: safeContent };
}
