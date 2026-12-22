import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T) => cb(payload);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api = {
  getInitialState: () => ipcRenderer.invoke('glance:get-initial-state'),
  updateSettings: (partial: Record<string, unknown>) =>
    ipcRenderer.invoke('glance:update-settings', partial),
  updatePlayback: (partial: Record<string, unknown>) =>
    ipcRenderer.invoke('glance:update-playback', partial),
  restartPlayback: () => ipcRenderer.invoke('glance:restart-playback'),
  saveScripts: (scripts: unknown[]) => ipcRenderer.invoke('glance:save-scripts', scripts),
  importScriptFile: () => ipcRenderer.invoke('glance:import-script'),
  exportScriptFile: (title: string, content: string) =>
    ipcRenderer.invoke('glance:export-script', title, content),
  setOverlayVisible: (visible: boolean) => ipcRenderer.invoke('glance:set-overlay-visible', visible),
  toggleOverlayVisibility: () => ipcRenderer.invoke('glance:toggle-overlay-visibility'),
  saveOverlayPosition: () => ipcRenderer.invoke('glance:save-overlay-position'),
  resetOverlayPosition: () => ipcRenderer.invoke('glance:reset-overlay-position'),
  getCapabilities: () => ipcRenderer.invoke('glance:get-capabilities'),
  windowAction: (windowName: 'dashboard' | 'overlay', action: 'minimize' | 'maximize' | 'close') =>
    ipcRenderer.send('glance:window-action', windowName, action),
  openDashboard: (tab?: string) => ipcRenderer.send('glance:open-dashboard', tab),
  onSettingsChanged: <T>(cb: (settings: T) => void) => subscribe<T>('glance:settings-changed', cb),
  onScriptsChanged: <T>(cb: (scripts: T) => void) => subscribe<T>('glance:scripts-changed', cb),
  onPlaybackChanged: <T>(cb: (playback: T) => void) => subscribe<T>('glance:playback-changed', cb),
  onShortcutTriggered: <T>(cb: (action: T) => void) => subscribe<T>('glance:shortcut-triggered', cb),
  onNavigateTab: <T>(cb: (tab: T) => void) => subscribe<T>('glance:navigate-tab', cb),
};

contextBridge.exposeInMainWorld('glanceAPI', api);
