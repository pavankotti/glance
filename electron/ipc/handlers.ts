import { BrowserWindow, dialog, globalShortcut, ipcMain, screen } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { LocalStore } from './store';
import {
  GlanceSettings,
  OverlayPosition,
  PlaybackState,
  isValidTab,
  isValidWindowAction,
  isValidWindowName,
  sanitizeExportText,
  sanitizePlaybackPatch,
  sanitizeScripts,
  sanitizeSettingsPatch,
} from './validators';

export interface CapabilityReport {
  platform: string;
  sessionType: 'wayland' | 'x11' | 'unknown';
  desktop: string;
  ozoneBackend: 'wayland' | 'x11' | 'auto';
  isElectron: true;
  electronVersion: string;
  chromeVersion: string;
  transparentWindow: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  alwaysOnTop: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  repositionAndSave: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  clickThrough: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  globalShortcuts: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  dragMove: { level: 'supported' | 'partial' | 'limited' | 'unsupported'; note: string };
  recommendations: string[];
}

export interface WindowController {
  getDashboard: () => BrowserWindow | null;
  getOverlay: () => BrowserWindow | null;
  ensureOverlay: () => BrowserWindow;
  ensureDashboard: () => BrowserWindow;
  applyOverlaySettings: (settings: GlanceSettings) => void;
  getDefaultOverlayPosition: (width: number, height: number) => OverlayPosition;
  getCapabilities: () => CapabilityReport;
}

export function normalizeShortcutToAccelerator(binding: string): string | null {
  const cleaned = binding.trim();
  if (!cleaned) return null;
  if (cleaned === 'Escape') return null; // Never steal Escape globally
  return cleaned
    .replace(/\bCtrl\b/gi, 'CommandOrControl')
    .replace(/\bArrowUp\b/gi, 'Up')
    .replace(/\bArrowDown\b/gi, 'Down')
    .replace(/\bArrowLeft\b/gi, 'Left')
    .replace(/\bArrowRight\b/gi, 'Right')
    .replace(/\bMeta\b/gi, 'Super');
}

export class IpcManager {
  private readonly store: LocalStore;
  private readonly windows: WindowController;
  private playback: PlaybackState = { isPlaying: true, restartToken: 0 };

  constructor(store: LocalStore, windows: WindowController) {
    this.store = store;
    this.windows = windows;
  }

  public getPlayback(): PlaybackState {
    return this.playback;
  }

  private broadcast(channel: string, payload: unknown): void {
    const dashboard = this.windows.getDashboard();
    const overlay = this.windows.getOverlay();
    if (dashboard && !dashboard.isDestroyed()) dashboard.webContents.send(channel, payload);
    if (overlay && !overlay.isDestroyed()) overlay.webContents.send(channel, payload);
  }

  public triggerShortcutAction(
    action: 'togglePlay' | 'speedUp' | 'speedDown' | 'toggleHud' | 'restart' | 'exitEditMode'
  ): void {
    if (action === 'togglePlay') {
      this.playback = { ...this.playback, isPlaying: !this.playback.isPlaying };
      this.broadcast('glance:playback-changed', this.playback);
      return;
    }
    if (action === 'restart') {
      this.playback = { ...this.playback, restartToken: this.playback.restartToken + 1 };
      this.broadcast('glance:playback-changed', this.playback);
      return;
    }
    if (action === 'speedUp' || action === 'speedDown') {
      const current = this.store.getSettings().speedMultiplier;
      const delta = action === 'speedUp' ? 0.1 : -0.1;
      const next = Math.min(4.0, Math.max(0.2, Number((current + delta).toFixed(2))));
      const updated = this.store.updateSettings({ speedMultiplier: next });
      this.broadcast('glance:settings-changed', updated);
      return;
    }
    if (action === 'toggleHud') {
      const current = this.store.getSettings().hudVisible;
      const updated = this.store.updateSettings({ hudVisible: !current });
      this.broadcast('glance:settings-changed', updated);
      return;
    }
    this.broadcast('glance:shortcut-triggered', action);
  }

  public syncGlobalShortcuts(): void {
    globalShortcut.unregisterAll();
    const settings = this.store.getSettings();
    if (!settings.enableGlobalShortcuts) return;

    const entries: Array<[keyof GlanceSettings['shortcuts'], 'togglePlay' | 'speedUp' | 'speedDown' | 'toggleHud' | 'restart']> = [
      ['togglePlay', 'togglePlay'],
      ['speedUp', 'speedUp'],
      ['speedDown', 'speedDown'],
      ['toggleHud', 'toggleHud'],
      ['restart', 'restart'],
    ];

    for (const [key, action] of entries) {
      const accel = normalizeShortcutToAccelerator(settings.shortcuts[key]);
      // Skip bare Space/Up/Down when registering globally so we don't break typing in other apps
      if (!accel || /^(Space|Up|Down|Left|Right)$/i.test(accel)) continue;
      try {
        globalShortcut.register(accel, () => this.triggerShortcutAction(action));
      } catch (err) {
        console.warn(`[Glance] Could not register global shortcut "${accel}":`, err);
      }
    }
  }

  public registerHandlers(): void {
    ipcMain.handle('glance:get-initial-state', () => {
      return {
        settings: this.store.getSettings(),
        scripts: this.store.getScripts(),
        playback: this.playback,
        capabilities: this.windows.getCapabilities(),
      };
    });

    ipcMain.handle('glance:get-capabilities', () => {
      return this.windows.getCapabilities();
    });

    ipcMain.handle('glance:update-settings', (_event, rawPatch: unknown) => {
      const patch = sanitizeSettingsPatch(rawPatch, this.store.getSettings());
      const prev = this.store.getSettings();
      const updated = this.store.updateSettings(patch);

      this.windows.applyOverlaySettings(updated);
      if (
        patch.enableGlobalShortcuts !== undefined ||
        patch.shortcuts !== undefined ||
        prev.enableGlobalShortcuts !== updated.enableGlobalShortcuts
      ) {
        this.syncGlobalShortcuts();
      }
      this.broadcast('glance:settings-changed', updated);
      return updated;
    });

    ipcMain.handle('glance:update-playback', (_event, rawPatch: unknown) => {
      const patch = sanitizePlaybackPatch(rawPatch);
      this.playback = { ...this.playback, ...patch };
      this.broadcast('glance:playback-changed', this.playback);
      return this.playback;
    });

    ipcMain.handle('glance:restart-playback', () => {
      this.playback = {
        ...this.playback,
        restartToken: this.playback.restartToken + 1,
      };
      this.broadcast('glance:playback-changed', this.playback);
      return this.playback;
    });

    ipcMain.handle('glance:save-scripts', (_event, rawScripts: unknown) => {
      const cleaned = sanitizeScripts(rawScripts);
      if (!cleaned) return this.store.getScripts();
      const saved = this.store.setScripts(cleaned);
      this.broadcast('glance:scripts-changed', saved);
      return saved;
    });

    ipcMain.handle('glance:import-script', async () => {
      const parent = this.windows.getDashboard() ?? undefined;
      const result = await dialog.showOpenDialog(parent as BrowserWindow, {
        title: 'Import Script',
        filters: [
          { name: 'Text & Markdown', extensions: ['txt', 'md', 'markdown'] },
          { name: 'All Files', extensions: ['*'] },
        ],
        properties: ['openFile'],
      });
      if (result.canceled || result.filePaths.length === 0) {
        return { imported: false };
      }
      const filePath = result.filePaths[0];
      try {
        const content = fs.readFileSync(filePath, 'utf-8').slice(0, 500_000);
        const title = path.basename(filePath, path.extname(filePath));
        return { imported: true, title, content };
      } catch (err) {
        console.error('[Glance] Failed to read script file:', err);
        return { imported: false };
      }
    });

    ipcMain.handle('glance:export-script', async (_event, rawTitle: unknown, rawContent: unknown) => {
      const clean = sanitizeExportText(rawTitle, rawContent);
      if (!clean) return { saved: false };
      const parent = this.windows.getDashboard() ?? undefined;
      const safeFile = clean.title.replace(/[^a-zA-Z0-9._ -]/g, '_').slice(0, 80) || 'glance-script';
      const result = await dialog.showSaveDialog(parent as BrowserWindow, {
        title: 'Export Script',
        defaultPath: `${safeFile}.txt`,
        filters: [
          { name: 'Text File', extensions: ['txt'] },
          { name: 'Markdown File', extensions: ['md'] },
        ],
      });
      if (result.canceled || !result.filePath) {
        return { saved: false };
      }
      try {
        fs.writeFileSync(result.filePath, clean.content, 'utf-8');
        return { saved: true, path: result.filePath };
      } catch (err) {
        console.error('[Glance] Failed to export script file:', err);
        return { saved: false };
      }
    });

    ipcMain.handle('glance:set-overlay-visible', (_event, rawVisible: unknown) => {
      const visible = Boolean(rawVisible);
      const updated = this.store.updateSettings({ overlayVisible: visible });
      const overlay = this.windows.ensureOverlay();
      if (visible) {
        overlay.showInactive();
        this.windows.applyOverlaySettings(updated);
      } else {
        overlay.hide();
      }
      this.broadcast('glance:settings-changed', updated);
      return visible;
    });

    ipcMain.handle('glance:toggle-overlay-visibility', () => {
      const next = !this.store.getSettings().overlayVisible;
      const updated = this.store.updateSettings({ overlayVisible: next });
      const overlay = this.windows.ensureOverlay();
      if (next) {
        overlay.showInactive();
        this.windows.applyOverlaySettings(updated);
      } else {
        overlay.hide();
      }
      this.broadcast('glance:settings-changed', updated);
      return next;
    });

    ipcMain.handle('glance:save-overlay-position', () => {
      const overlay = this.windows.getOverlay();
      if (!overlay || overlay.isDestroyed()) return null;
      const [x, y] = overlay.getPosition();
      const pos: OverlayPosition = { x, y };
      const updated = this.store.updateSettings({ savedPosition: pos });
      this.broadcast('glance:settings-changed', updated);
      return pos;
    });

    ipcMain.handle('glance:reset-overlay-position', () => {
      const overlay = this.windows.ensureOverlay();
      const settings = this.store.getSettings();
      const pos = this.windows.getDefaultOverlayPosition(settings.overlayWidth, settings.overlayHeight);
      try {
        const display = screen.getPrimaryDisplay();
        const bounds = display.workArea;
        const clampedX = Math.max(bounds.x, Math.min(pos.x, bounds.x + bounds.width - 120));
        const clampedY = Math.max(bounds.y, Math.min(pos.y, bounds.y + bounds.height - 60));
        overlay.setPosition(clampedX, clampedY, false);
        const updated = this.store.updateSettings({ savedPosition: { x: clampedX, y: clampedY } });
        this.broadcast('glance:settings-changed', updated);
        return { x: clampedX, y: clampedY };
      } catch {
        return null;
      }
    });

    ipcMain.on('glance:window-action', (_event, rawWin: unknown, rawAction: unknown) => {
      if (!isValidWindowName(rawWin) || !isValidWindowAction(rawAction)) return;
      const win = rawWin === 'dashboard' ? this.windows.getDashboard() : this.windows.getOverlay();
      if (!win || win.isDestroyed()) return;
      if (rawAction === 'minimize') {
        win.minimize();
      } else if (rawAction === 'maximize') {
        if (win.isMaximized()) win.unmaximize();
        else win.maximize();
      } else if (rawAction === 'close') {
        if (rawWin === 'overlay') {
          const updated = this.store.updateSettings({ overlayVisible: false });
          win.hide();
          this.broadcast('glance:settings-changed', updated);
        } else {
          win.close();
        }
      }
    });

    ipcMain.on('glance:open-dashboard', (_event, rawTab: unknown) => {
      const dashboard = this.windows.ensureDashboard();
      if (dashboard.isMinimized()) dashboard.restore();
      dashboard.show();
      dashboard.focus();
      if (isValidTab(rawTab)) {
        dashboard.webContents.send('glance:navigate-tab', rawTab);
      }
    });
  }
}
