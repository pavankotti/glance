import { app, BrowserWindow, globalShortcut, Menu, nativeImage, screen, Tray } from 'electron';
import path from 'node:path';
import { CapabilityReport, IpcManager, WindowController } from './ipc/handlers';
import { LocalStore } from './ipc/store';
import { GlanceSettings, OverlayPosition } from './ipc/validators';

// ---------------------------------------------------------------------------
// Linux Wayland / XWayland Detection (must run BEFORE app 'ready')
// ---------------------------------------------------------------------------
const rawSessionType = (process.env.XDG_SESSION_TYPE || '').toLowerCase();
const sessionType: 'wayland' | 'x11' | 'unknown' =
  rawSessionType === 'wayland' || Boolean(process.env.WAYLAND_DISPLAY)
    ? 'wayland'
    : rawSessionType === 'x11' || Boolean(process.env.DISPLAY)
      ? 'x11'
      : 'unknown';

const requestedOzone = (process.env.GLANCE_OZONE_PLATFORM || '').toLowerCase();
let activeOzoneBackend: 'wayland' | 'x11' | 'auto' = 'auto';

if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-transparent-visuals');
  // Avoid GPU alpha glitches on Mesa/Intel/Wayland stacks
  if (requestedOzone === 'wayland') {
    app.commandLine.appendSwitch('ozone-platform', 'wayland');
    activeOzoneBackend = 'wayland';
  } else if (requestedOzone === 'x11') {
    app.commandLine.appendSwitch('ozone-platform', 'x11');
    activeOzoneBackend = 'x11';
  } else if (sessionType === 'wayland' && Boolean(process.env.DISPLAY)) {
    // Prefer XWayland by default on Ubuntu GNOME Wayland so always-on-top,
    // click-through, and saved webcam-aligned coordinates actually work.
    app.commandLine.appendSwitch('ozone-platform', 'x11');
    activeOzoneBackend = 'x11';
  } else if (sessionType === 'wayland') {
    app.commandLine.appendSwitch('ozone-platform', 'wayland');
    activeOzoneBackend = 'wayland';
  } else {
    activeOzoneBackend = 'x11';
  }
}

function buildCapabilityReport(): CapabilityReport {
  const isWaylandNative = process.platform === 'linux' && activeOzoneBackend === 'wayland';
  const isXWayland = process.platform === 'linux' && sessionType === 'wayland' && activeOzoneBackend === 'x11';
  const desktop = process.env.XDG_CURRENT_DESKTOP || process.env.DESKTOP_SESSION || process.platform;

  if (isWaylandNative) {
    return {
      platform: process.platform,
      sessionType,
      desktop,
      ozoneBackend: activeOzoneBackend,
      isElectron: true,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      transparentWindow: {
        level: 'supported',
        note: 'ARGB alpha transparency works on GNOME Mutter Wayland. System backdrop blur is not exposed to Electron.',
      },
      alwaysOnTop: {
        level: 'limited',
        note: 'GNOME Mutter does not honor programmatic always-on-top for normal Wayland clients. Use Alt+Space → Always on Top or launch via XWayland.',
      },
      repositionAndSave: {
        level: 'unsupported',
        note: 'Wayland forbids clients from reading or setting global screen coordinates. Drag manually or switch to XWayland to save positions.',
      },
      clickThrough: {
        level: 'limited',
        note: 'Input region forwarding is unreliable on native Wayland. Keep the Dashboard open so you can always disable click-through.',
      },
      globalShortcuts: {
        level: 'limited',
        note: 'GNOME 46 restricts global key capture for native Wayland apps. Window-focused shortcuts work inside Glance.',
      },
      dragMove: {
        level: 'partial',
        note: 'Compositor-assisted dragging works via the drag handle; edge resizing may vary on Mutter.',
      },
      recommendations: [
        'Run Glance in default XWayland mode (without GLANCE_OZONE_PLATFORM=wayland) for reliable always-on-top, position restore, and click-through.',
        'If you prefer Native Wayland, press Alt+Space on the overlay to pin it "Always on Top" in GNOME Shell.',
      ],
    };
  }

  if (isXWayland) {
    return {
      platform: process.platform,
      sessionType,
      desktop,
      ozoneBackend: activeOzoneBackend,
      isElectron: true,
      electronVersion: process.versions.electron,
      chromeVersion: process.versions.chrome,
      transparentWindow: {
        level: 'supported',
        note: 'ARGB transparent overlay active via XWayland on GNOME Mutter.',
      },
      alwaysOnTop: {
        level: 'supported',
        note: 'Supported via XWayland window manager hints (floating/screen-saver level).',
      },
      repositionAndSave: {
        level: 'supported',
        note: 'Exact X/Y screen coordinates can be read, saved, and restored across launches.',
      },
      clickThrough: {
        level: 'supported',
        note: 'XShape input mask click-through works on XWayland. Disable anytime from the Dashboard.',
      },
      globalShortcuts: {
        level: 'partial',
        note: 'Works when X11 windows are focused. GNOME Shell isolates keystrokes inside native Wayland apps (e.g. Chrome/Meet running natively).',
      },
      dragMove: {
        level: 'supported',
        note: 'Smooth dragging and edge resizing supported via XWayland.',
      },
      recommendations: [
        'Running via XWayland automatically to unlock always-on-top, saved webcam coordinates, and click-through on Ubuntu 24.04 GNOME.',
        'To test native Wayland instead, launch with: GLANCE_OZONE_PLATFORM=wayland glance-teleprompter',
      ],
    };
  }

  return {
    platform: process.platform,
    sessionType,
    desktop,
    ozoneBackend: activeOzoneBackend,
    isElectron: true,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome,
    transparentWindow: {
      level: 'supported',
      note: 'Transparent frameless overlay supported.',
    },
    alwaysOnTop: {
      level: 'supported',
      note: 'Always-on-top floating window supported.',
    },
    repositionAndSave: {
      level: 'supported',
      note: 'Exact screen coordinates can be saved and restored.',
    },
    clickThrough: {
      level: 'supported',
      note: 'Click-through mouse event passthrough supported.',
    },
    globalShortcuts: {
      level: 'supported',
      note: 'System-wide global shortcuts supported when enabled.',
    },
    dragMove: {
      level: 'supported',
      note: 'Dragging and edge resizing supported.',
    },
    recommendations: [
      'Position the center reading zone right below your laptop webcam for natural eye contact.',
    ],
  };
}

let dashboardWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: LocalStore;
let ipcManager: IpcManager;
let isQuitting = false;
let resizePersistTimer: NodeJS.Timeout | null = null;
let movePersistTimer: NodeJS.Timeout | null = null;

function getRendererUrl(route: 'dashboard' | 'overlay'): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl}/#/${route}`;
  }
  return `file://${path.join(__dirname, '..', 'dist', 'index.html')}#/${route}`;
}

function getDefaultOverlayPosition(width: number, height: number): OverlayPosition {
  const primary = screen.getPrimaryDisplay();
  const { x, y, width: workW } = primary.workArea;
  const targetX = Math.round(x + (workW - width) / 2);
  const targetY = Math.round(y + Math.max(8, Math.min(20, height * 0.14)));
  return { x: targetX, y: targetY };
}

function getIconPath(): string {
  const candidate = path.join(__dirname, '..', 'build', 'icon.png');
  return candidate;
}

function createDashboardWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 980,
    height: 640,
    minWidth: 760,
    minHeight: 520,
    frame: false,
    transparent: false,
    backgroundColor: '#13101d',
    show: false,
    title: 'Glance — Control Dashboard',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.loadURL(getRendererUrl('dashboard'));

  win.once('ready-to-show', () => {
    win.show();
  });

  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.on('close', () => {
    // Closing the main dashboard quits cleanly (unless triggered by app shutdown)
    if (!isQuitting) {
      isQuitting = true;
      app.quit();
    }
  });

  win.on('closed', () => {
    dashboardWindow = null;
  });

  return win;
}

function createOverlayWindow(): BrowserWindow {
  const settings = store.getSettings();
  const width = Math.max(320, Math.min(2400, settings.overlayWidth));
  const height = Math.max(56, Math.min(360, settings.overlayHeight));
  const defaultPos = getDefaultOverlayPosition(width, height);
  const initialPos =
    settings.savedPosition && activeOzoneBackend !== 'wayland' ? settings.savedPosition : defaultPos;

  const win = new BrowserWindow({
    width,
    height,
    x: activeOzoneBackend !== 'wayland' ? initialPos.x : undefined,
    y: activeOzoneBackend !== 'wayland' ? initialPos.y : undefined,
    minWidth: 320,
    minHeight: 56,
    maxWidth: 2400,
    maxHeight: 360,
    frame: false,
    transparent: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    alwaysOnTop: settings.alwaysOnTop,
    skipTaskbar: false,
    resizable: true,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: 'Glance — Teleprompter Overlay',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  win.loadURL(getRendererUrl('overlay'));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.once('ready-to-show', () => {
    applyOverlaySettings(store.getSettings());
    if (store.getSettings().overlayVisible) {
      win.showInactive();
    }
  });

  win.on('resize', () => {
    if (resizePersistTimer) clearTimeout(resizePersistTimer);
    resizePersistTimer = setTimeout(() => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      const [nextW, nextH] = overlayWindow.getSize();
      const updated = store.updateSettings({
        overlayWidth: Math.max(320, Math.min(2400, nextW)),
        overlayHeight: Math.max(56, Math.min(360, nextH)),
      });
      if (dashboardWindow && !dashboardWindow.isDestroyed()) {
        dashboardWindow.webContents.send('glance:settings-changed', updated);
      }
    }, 220);
  });

  win.on('move', () => {
    if (activeOzoneBackend === 'wayland') return;
    if (movePersistTimer) clearTimeout(movePersistTimer);
    movePersistTimer = setTimeout(() => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      const [x, y] = overlayWindow.getPosition();
      const updated = store.updateSettings({ savedPosition: { x, y } });
      if (dashboardWindow && !dashboardWindow.isDestroyed()) {
        dashboardWindow.webContents.send('glance:settings-changed', updated);
      }
    }, 280);
  });

  win.on('closed', () => {
    overlayWindow = null;
  });

  return win;
}

function applyOverlaySettings(settings: GlanceSettings): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;

  try {
    overlayWindow.setAlwaysOnTop(settings.alwaysOnTop, 'floating');
  } catch (err) {
    console.warn('[Glance] setAlwaysOnTop failed:', err);
  }

  try {
    overlayWindow.setIgnoreMouseEvents(settings.clickThrough, { forward: true });
  } catch (err) {
    console.warn('[Glance] setIgnoreMouseEvents failed:', err);
  }

  const [curW, curH] = overlayWindow.getSize();
  const targetW = Math.max(320, Math.min(2400, settings.overlayWidth));
  const targetH = Math.max(56, Math.min(360, settings.overlayHeight));
  if (Math.abs(curW - targetW) > 1 || Math.abs(curH - targetH) > 1) {
    try {
      overlayWindow.setSize(targetW, targetH, false);
    } catch {
      // Ignore if compositor rejects resize while minimized
    }
  }
}

function setupTray(): void {
  try {
    const icon = nativeImage.createFromPath(getIconPath());
    if (icon.isEmpty()) return;
    tray = new Tray(icon.resize({ width: 18, height: 18 }));
    tray.setToolTip('Glance Teleprompter');
    const menu = Menu.buildFromTemplate([
      {
        label: 'Show Dashboard',
        click: () => {
          const win = dashboardWindow ?? createDashboardWindow();
          dashboardWindow = win;
          win.show();
          win.focus();
        },
      },
      {
        label: 'Toggle Overlay',
        click: () => {
          const next = !store.getSettings().overlayVisible;
          const updated = store.updateSettings({ overlayVisible: next });
          const overlay = overlayWindow ?? createOverlayWindow();
          overlayWindow = overlay;
          if (next) overlay.showInactive();
          else overlay.hide();
          if (dashboardWindow && !dashboardWindow.isDestroyed()) {
            dashboardWindow.webContents.send('glance:settings-changed', updated);
          }
        },
      },
      {
        label: 'Play / Pause',
        click: () => ipcManager.triggerShortcutAction('togglePlay'),
      },
      {
        label: 'Disable Click-Through',
        click: () => {
          const updated = store.updateSettings({ clickThrough: false });
          applyOverlaySettings(updated);
          if (dashboardWindow && !dashboardWindow.isDestroyed()) {
            dashboardWindow.webContents.send('glance:settings-changed', updated);
          }
          if (overlayWindow && !overlayWindow.isDestroyed()) {
            overlayWindow.webContents.send('glance:settings-changed', updated);
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Glance',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray.setContextMenu(menu);
  } catch {
    // Tray is optional on minimal desktop sessions
  }
}

const windowController: WindowController = {
  getDashboard: () => dashboardWindow,
  getOverlay: () => overlayWindow,
  ensureOverlay: () => {
    if (!overlayWindow || overlayWindow.isDestroyed()) {
      overlayWindow = createOverlayWindow();
    }
    return overlayWindow;
  },
  ensureDashboard: () => {
    if (!dashboardWindow || dashboardWindow.isDestroyed()) {
      dashboardWindow = createDashboardWindow();
    }
    return dashboardWindow;
  },
  applyOverlaySettings,
  getDefaultOverlayPosition,
  getCapabilities: buildCapabilityReport,
};

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (dashboardWindow && !dashboardWindow.isDestroyed()) {
      if (dashboardWindow.isMinimized()) dashboardWindow.restore();
      dashboardWindow.show();
      dashboardWindow.focus();
    }
  });

  app.whenReady().then(() => {
    store = new LocalStore();
    ipcManager = new IpcManager(store, windowController);
    ipcManager.registerHandlers();

    dashboardWindow = createDashboardWindow();
    overlayWindow = createOverlayWindow();
    ipcManager.syncGlobalShortcuts();
    setupTray();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
    if (store) store.flushSync();
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
