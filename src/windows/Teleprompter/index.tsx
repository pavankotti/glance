import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  EyeOff,
  GripHorizontal,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import {
  DEFAULT_PLAYBACK,
  DEFAULT_SCRIPTS,
  DEFAULT_SETTINGS,
  GlanceSettings,
  PlaybackState,
  ScriptDocument,
  ShortcutAction,
} from '@/types';
import { getGlanceAPI } from '@/services/platform';
import { settingsStorage } from '@/services/settingsStorage';
import { scriptStorage } from '@/services/scriptStorage';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { MarqueeTrack } from '@/components/MarqueeTrack';

export const TeleprompterWindow: React.FC = () => {
  const [settings, setSettings] = useState<GlanceSettings>(DEFAULT_SETTINGS);
  const [scripts, setScripts] = useState<ScriptDocument[]>(DEFAULT_SCRIPTS);
  const [playback, setPlayback] = useState<PlaybackState>(DEFAULT_PLAYBACK);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    const api = getGlanceAPI();
    let mounted = true;

    api.getInitialState().then((state) => {
      if (!mounted) return;
      setSettings(state.settings);
      setScripts(state.scripts);
      setPlayback(state.playback);
    });

    const offSettings = settingsStorage.subscribe((next) => setSettings(next));
    const offScripts = scriptStorage.subscribe((next) => setScripts(next));
    const offPlayback = settingsStorage.subscribePlayback((next) => setPlayback(next));

    return () => {
      mounted = false;
      offSettings();
      offScripts();
      offPlayback();
    };
  }, []);

  const activeScriptContent = useMemo(() => {
    const match = scripts.find((s) => s.id === settings.activeScriptId) ?? scripts[0];
    return match?.content ?? '';
  }, [scripts, settings.activeScriptId]);

  const handleShortcut = useCallback(
    (action: ShortcutAction) => {
      if (action === 'togglePlay') {
        settingsStorage.setPlayback({ isPlaying: !playback.isPlaying });
      } else if (action === 'restart') {
        settingsStorage.restart();
      } else if (action === 'speedUp') {
        const next = Math.min(4.0, Number((settings.speedMultiplier + 0.1).toFixed(2)));
        settingsStorage.update({ speedMultiplier: next });
      } else if (action === 'speedDown') {
        const next = Math.max(0.2, Number((settings.speedMultiplier - 0.1).toFixed(2)));
        settingsStorage.update({ speedMultiplier: next });
      } else if (action === 'toggleHud') {
        settingsStorage.update({ hudVisible: !settings.hudVisible });
      }
    },
    [playback.isPlaying, settings.speedMultiplier, settings.hudVisible]
  );

  useKeyboardShortcuts(settings.shortcuts, handleShortcut);

  const adjustSpeed = (delta: number) => {
    const next = Math.min(4.0, Math.max(0.2, Number((settings.speedMultiplier + delta).toFixed(2))));
    settingsStorage.update({ speedMultiplier: next });
  };

  const showControls = settings.hudVisible && hovered && !settings.clickThrough;

  return (
    <div
      className="relative w-screen h-screen bg-transparent flex items-center justify-center p-0 overflow-hidden"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Drag surface wraps the entire overlay pill */}
      <div className="relative w-full h-full app-drag">
        <MarqueeTrack
          scriptContent={activeScriptContent}
          settings={settings}
          isPlaying={playback.isPlaying}
          restartToken={playback.restartToken}
        />

        {/* Minimal floating control strip shown only on hover when HUD is enabled */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              className="app-no-drag absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 px-2 py-1 rounded-full bg-obsidian-950/90 border border-white/15 shadow-[0_8px_24px_rgba(0,0,0,0.55)] backdrop-blur-md z-30"
            >
              <span
                className="app-drag px-1 text-slate-400 hover:text-slate-200 cursor-grab active:cursor-grabbing"
                title="Drag overlay"
              >
                <GripHorizontal className="w-3.5 h-3.5" />
              </span>

              <div className="w-px h-3.5 bg-white/15 mx-0.5" />

              <button
                type="button"
                onClick={() => settingsStorage.setPlayback({ isPlaying: !playback.isPlaying })}
                title={playback.isPlaying ? 'Pause (Space)' : 'Resume (Space)'}
                className="p-1 rounded-full text-slate-100 hover:bg-accent-600/35 hover:text-white transition-colors"
              >
                {playback.isPlaying ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={() => adjustSpeed(-0.1)}
                title="Slower (Arrow Down)"
                className="p-1 rounded-full text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Minus className="w-3 h-3" />
              </button>

              <span className="text-[11px] font-mono tabular-nums text-slate-200 min-w-[32px] text-center">
                {settings.speedMultiplier.toFixed(1)}x
              </span>

              <button
                type="button"
                onClick={() => adjustSpeed(0.1)}
                title="Faster (Arrow Up)"
                className="p-1 rounded-full text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => settingsStorage.restart()}
                title="Restart (Ctrl+R)"
                className="p-1 rounded-full text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
              </button>

              <div className="w-px h-3.5 bg-white/15 mx-0.5" />

              <button
                type="button"
                onClick={() => settingsStorage.update({ hudVisible: false })}
                title="Hide overlay controls (Ctrl+H)"
                className="p-1 rounded-full text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
              >
                <EyeOff className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => getGlanceAPI().openDashboard('controls')}
                title="Open Dashboard"
                className="p-1 rounded-full text-slate-300 hover:bg-accent-600/35 hover:text-white transition-colors"
              >
                <Settings className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => getGlanceAPI().windowAction('overlay', 'close')}
                title="Hide overlay"
                className="p-1 rounded-full text-slate-400 hover:bg-rose-500/25 hover:text-rose-200 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Subtle status pill when paused manually or actively breathing on a Smart Pause */}
        {!playback.isPlaying && !showControls && (
          <div className="pointer-events-none absolute top-2 right-3 flex items-center gap-1 px-2 py-0.5 rounded-full bg-obsidian-950/80 border border-amber-400/35 text-[10px] font-medium text-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            Paused
          </div>
        )}
      </div>
    </div>
  );
};
