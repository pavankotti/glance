import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AppWindow,
  AudioWaveform,
  Eye,
  EyeOff,
  FileText,
  Info,
  Keyboard,
  Minus,
  Monitor,
  Palette,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import {
  BROWSER_FALLBACK_CAPABILITIES,
  DashboardTab,
  DEFAULT_PLAYBACK,
  DEFAULT_SCRIPTS,
  DEFAULT_SETTINGS,
  GlanceSettings,
  PlaybackState,
  RuntimeCapabilities,
  ScriptDocument,
  ShortcutAction,
} from '@/types';
import { getGlanceAPI } from '@/services/platform';
import { settingsStorage } from '@/services/settingsStorage';
import { createScriptDocument, scriptStorage } from '@/services/scriptStorage';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { PlaybackControls } from '@/components/PlaybackControls';
import { NaturalSpeakingSettingsPanel } from '@/components/NaturalSpeakingSettings';
import { ScriptEditor } from '@/components/ScriptEditor';
import { AppearanceSettings } from '@/components/AppearanceSettings';
import { OverlayControls } from '@/components/OverlayControls';
import { ShortcutsSettings } from '@/components/ShortcutsSettings';

const NAV_ITEMS: Array<{ id: DashboardTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'controls', label: 'Controls', icon: Sliders },
  { id: 'speaking', label: 'Speaking', icon: AudioWaveform },
  { id: 'editor', label: 'Editor', icon: FileText },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'window', label: 'Window', icon: AppWindow },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
  { id: 'about', label: 'About', icon: Info },
];

export const DashboardWindow: React.FC = () => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('controls');
  const [settings, setSettings] = useState<GlanceSettings>(DEFAULT_SETTINGS);
  const [scripts, setScripts] = useState<ScriptDocument[]>(DEFAULT_SCRIPTS);
  const [playback, setPlayback] = useState<PlaybackState>(DEFAULT_PLAYBACK);
  const [capabilities, setCapabilities] = useState<RuntimeCapabilities>(BROWSER_FALLBACK_CAPABILITIES);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');

  const scriptSaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const api = getGlanceAPI();
    let mounted = true;

    api.getInitialState().then((state) => {
      if (!mounted) return;
      setSettings(state.settings);
      setScripts(state.scripts);
      setPlayback(state.playback);
      setCapabilities(state.capabilities);
    });

    const offSettings = settingsStorage.subscribe((next) => setSettings(next));
    const offScripts = scriptStorage.subscribe((next) => setScripts(next));
    const offPlayback = settingsStorage.subscribePlayback((next) => setPlayback(next));
    const offNav = api.onNavigateTab((tab) => setActiveTab(tab));

    return () => {
      mounted = false;
      offSettings();
      offScripts();
      offPlayback();
      offNav();
      if (scriptSaveTimerRef.current) window.clearTimeout(scriptSaveTimerRef.current);
    };
  }, []);

  const activeScript = useMemo(
    () => scripts.find((s) => s.id === settings.activeScriptId) ?? scripts[0] ?? null,
    [scripts, settings.activeScriptId]
  );

  const handleUpdateSettings = useCallback((patch: Partial<GlanceSettings>) => {
    setSettings((prev) => ({
      ...prev,
      ...patch,
      shortcuts: patch.shortcuts ? { ...prev.shortcuts, ...patch.shortcuts } : prev.shortcuts,
      naturalSpeaking: patch.naturalSpeaking ?? prev.naturalSpeaking,
    }));
    settingsStorage.update(patch);
  }, []);

  const handleTogglePlay = useCallback(() => {
    const next = !playback.isPlaying;
    setPlayback((prev) => ({ ...prev, isPlaying: next }));
    settingsStorage.setPlayback({ isPlaying: next });
  }, [playback.isPlaying]);

  const handleRestart = useCallback(() => {
    settingsStorage.restart();
  }, []);

  const handleUpdateScripts = useCallback(
    (nextScripts: ScriptDocument[], nextActiveId?: string) => {
      setScripts(nextScripts);
      setSaveStatus('saving');
      if (nextActiveId !== undefined) {
        handleUpdateSettings({ activeScriptId: nextActiveId });
      }
      if (scriptSaveTimerRef.current) window.clearTimeout(scriptSaveTimerRef.current);
      scriptSaveTimerRef.current = window.setTimeout(async () => {
        await scriptStorage.saveAll(nextScripts);
        setSaveStatus('saved');
      }, 220);
    },
    [handleUpdateSettings]
  );

  const handleImportScript = useCallback(async () => {
    const res = await scriptStorage.importFromFile();
    if (!res.imported || res.content === undefined) return;
    const doc = createScriptDocument(res.title || 'Imported Script', res.content);
    handleUpdateScripts([doc, ...scripts], doc.id);
  }, [scripts, handleUpdateScripts]);

  const handleExportScript = useCallback(async (script: ScriptDocument) => {
    await scriptStorage.exportToFile(script.title || 'glance-script', script.content);
  }, []);

  const handleShortcut = useCallback(
    (action: ShortcutAction) => {
      if (action === 'togglePlay') handleTogglePlay();
      else if (action === 'restart') handleRestart();
      else if (action === 'speedUp') {
        handleUpdateSettings({
          speedMultiplier: Math.min(4.0, Number((settings.speedMultiplier + 0.1).toFixed(2))),
        });
      } else if (action === 'speedDown') {
        handleUpdateSettings({
          speedMultiplier: Math.max(0.2, Number((settings.speedMultiplier - 0.1).toFixed(2))),
        });
      } else if (action === 'toggleHud') {
        handleUpdateSettings({ hudVisible: !settings.hudVisible });
      }
    },
    [handleTogglePlay, handleRestart, handleUpdateSettings, settings.speedMultiplier, settings.hudVisible]
  );

  useKeyboardShortcuts(settings.shortcuts, handleShortcut);

  const api = getGlanceAPI();

  return (
    <div className="w-screen h-screen bg-obsidian-900 text-slate-100 flex overflow-hidden border border-white/[0.09] rounded-xl shadow-2xl">
      {/* Left Sidebar */}
      <aside className="w-[196px] shrink-0 bg-obsidian-950/85 border-r border-white/[0.07] flex flex-col p-3.5 gap-5">
        <div className="app-drag flex items-center gap-2.5 pt-1">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center shadow-[0_6px_16px_rgba(124,58,237,0.45)] shrink-0">
            <Monitor className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight text-white leading-tight">Glance</h1>
            <p className="text-[11px] text-slate-400 truncate">Teleprompter</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-accent-600 text-white shadow-[0_4px_14px_rgba(124,58,237,0.42)]'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-white/[0.07] flex flex-col gap-2">
          <button
            type="button"
            onClick={() => settingsStorage.toggleOverlayVisibility()}
            className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
              settings.overlayVisible
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/20'
                : 'bg-white/[0.06] border-white/10 text-slate-300 hover:bg-white/[0.11]'
            }`}
          >
            {settings.overlayVisible ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                Overlay Visible
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Show Overlay
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono px-1">
            <span>{capabilities.sessionType}</span>
            <span>{capabilities.ozoneBackend}</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Custom Frameless Titlebar */}
        <header className="h-11 shrink-0 border-b border-white/[0.06] px-5 flex items-center justify-between app-drag">
          <span className="text-xs font-semibold text-slate-200">
            {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
          </span>

          {capabilities.isElectron && (
            <div className="flex items-center gap-1 app-no-drag">
              <button
                type="button"
                onClick={() => api.windowAction('dashboard', 'minimize')}
                title="Minimize"
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => api.windowAction('dashboard', 'maximize')}
                title="Maximize"
                className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => api.windowAction('dashboard', 'close')}
                title="Close Glance"
                className="p-1.5 rounded-md text-slate-400 hover:text-rose-200 hover:bg-rose-500/25 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </header>

        {/* Tab body */}
        <main className="flex-1 overflow-y-auto glance-scroll p-5 min-h-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="h-full"
            >
              {activeTab === 'controls' && (
                <PlaybackControls
                  settings={settings}
                  playback={playback}
                  activeScriptContent={activeScript?.content ?? ''}
                  capabilities={capabilities}
                  onUpdateSettings={handleUpdateSettings}
                  onTogglePlay={handleTogglePlay}
                  onRestart={handleRestart}
                />
              )}

              {activeTab === 'speaking' && (
                <NaturalSpeakingSettingsPanel
                  settings={settings}
                  playback={playback}
                  activeScriptContent={activeScript?.content ?? ''}
                  onUpdateSettings={handleUpdateSettings}
                  onTogglePlay={handleTogglePlay}
                  onRestart={handleRestart}
                />
              )}

              {activeTab === 'editor' && (
                <ScriptEditor
                  scripts={scripts}
                  activeScriptId={settings.activeScriptId}
                  saveStatus={saveStatus}
                  onSelectScript={(id) => handleUpdateSettings({ activeScriptId: id })}
                  onUpdateScripts={handleUpdateScripts}
                  onImportScript={handleImportScript}
                  onExportScript={handleExportScript}
                />
              )}

              {activeTab === 'appearance' && (
                <AppearanceSettings
                  settings={settings}
                  onUpdateSettings={handleUpdateSettings}
                />
              )}

              {activeTab === 'window' && (
                <OverlayControls
                  settings={settings}
                  capabilities={capabilities}
                  onUpdateSettings={handleUpdateSettings}
                  onToggleVisibility={() => settingsStorage.toggleOverlayVisibility()}
                  onSavePosition={async () => {
                    await settingsStorage.saveOverlayPosition();
                  }}
                  onResetPosition={async () => {
                    await settingsStorage.resetOverlayPosition();
                  }}
                />
              )}

              {activeTab === 'shortcuts' && (
                <ShortcutsSettings
                  settings={settings}
                  capabilities={capabilities}
                  onUpdateSettings={handleUpdateSettings}
                />
              )}

              {activeTab === 'about' && (
                <div className="max-w-2xl flex flex-col gap-4">
                  <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-5 flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center">
                        <Monitor className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-white">Glance Teleprompter v1.0.0</h2>
                        <p className="text-xs text-slate-400">
                          Minimal floating desktop teleprompter engineered for Ubuntu 24.04+
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed mt-2">
                      Glance uses a single GPU-accelerated text track rendered with dynamic CSS alpha masking across
                      three fixed visual zones (Left Buffer, Main Reading Region, Right Buffer). Every frame updates
                      via <code className="font-mono text-accent-300">requestAnimationFrame</code> with zero layout
                      thrashing and seamless infinite wrapping.
                    </p>
                  </div>

                  <div className="rounded-xl bg-obsidian-950/65 border border-white/[0.08] p-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400 block">Desktop Environment</span>
                      <span className="font-mono text-slate-100">{capabilities.desktop}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Session / Ozone Backend</span>
                      <span className="font-mono text-slate-100">
                        {capabilities.sessionType} / {capabilities.ozoneBackend}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Electron Runtime</span>
                      <span className="font-mono text-slate-100">
                        {capabilities.electronVersion ?? 'Browser Preview'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Chromium Engine</span>
                      <span className="font-mono text-slate-100">
                        {capabilities.chromeVersion ?? 'Web Host'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};
