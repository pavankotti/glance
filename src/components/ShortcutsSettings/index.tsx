import React, { useEffect, useState } from 'react';
import { Keyboard, RotateCcw, ShieldAlert } from 'lucide-react';
import {
  DEFAULT_SHORTCUTS,
  GlanceSettings,
  RuntimeCapabilities,
  ShortcutAction,
  ShortcutBindings,
} from '@/types';
import { formatKeyEventToBinding } from '@/hooks/useKeyboardShortcuts';
import { ToggleSwitch } from '@/components/ui';

interface ShortcutsSettingsProps {
  settings: GlanceSettings;
  capabilities: RuntimeCapabilities;
  onUpdateSettings: (patch: Partial<GlanceSettings>) => void;
}

const SHORTCUT_META: Array<{ key: ShortcutAction; label: string; description: string }> = [
  { key: 'togglePlay', label: 'Pause / Resume', description: 'Freeze or continue scrolling at exact offset' },
  { key: 'speedUp', label: 'Increase Speed', description: 'Step scrolling velocity up by +0.1x' },
  { key: 'speedDown', label: 'Decrease Speed', description: 'Step scrolling velocity down by -0.1x' },
  { key: 'toggleHud', label: 'Hide / Show Controls', description: 'Toggle the overlay inline control bar' },
  { key: 'restart', label: 'Restart Scrolling', description: 'Return text track cleanly to the beginning' },
  { key: 'exitEditMode', label: 'Exit Editing Mode', description: 'Blur active editor input and return focus' },
];

export const ShortcutsSettings: React.FC<ShortcutsSettingsProps> = ({
  settings,
  capabilities,
  onUpdateSettings,
}) => {
  const [recordingKey, setRecordingKey] = useState<ShortcutAction | null>(null);

  useEffect(() => {
    if (!recordingKey) return;
    const handleCapture = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const binding = formatKeyEventToBinding(event);
      if (!binding) return;
      const next: ShortcutBindings = { ...settings.shortcuts, [recordingKey]: binding };
      onUpdateSettings({ shortcuts: next });
      setRecordingKey(null);
    };
    window.addEventListener('keydown', handleCapture, true);
    return () => window.removeEventListener('keydown', handleCapture, true);
  }, [recordingKey, settings.shortcuts, onUpdateSettings]);

  const handleReset = () => {
    onUpdateSettings({ shortcuts: { ...DEFAULT_SHORTCUTS } });
    setRecordingKey(null);
  };

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-4">
        <ToggleSwitch
          checked={settings.enableGlobalShortcuts}
          onChange={(enableGlobalShortcuts) => onUpdateSettings({ enableGlobalShortcuts })}
          label="Enable Global Shortcuts (Modifier Combos Only)"
          description="Only modifier bindings like Ctrl+H and Ctrl+R are registered globally so bare Space/Arrow keys never disrupt typing in other apps."
          disabled={!capabilities.isElectron}
        />

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
      </div>

      {capabilities.sessionType === 'wayland' && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-100/90 leading-relaxed">
            <strong>GNOME Wayland Note:</strong> {capabilities.globalShortcuts.note}
          </p>
        </div>
      )}

      <div className="rounded-xl bg-obsidian-950/65 border border-white/[0.08] divide-y divide-white/[0.06]">
        {SHORTCUT_META.map((item) => {
          const isRecording = recordingKey === item.key;
          const binding = settings.shortcuts[item.key];
          return (
            <div key={item.key} className="px-4 py-3 flex items-center justify-between gap-4">
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium text-slate-100 flex items-center gap-2">
                  <Keyboard className="w-3.5 h-3.5 text-accent-400" />
                  {item.label}
                </span>
                <span className="text-xs text-slate-400">{item.description}</span>
              </div>

              <button
                type="button"
                onClick={() => setRecordingKey(isRecording ? null : item.key)}
                className={`px-3 py-1.5 min-w-[116px] rounded-lg font-mono text-xs font-semibold border transition-all ${
                  isRecording
                    ? 'bg-accent-600 border-accent-300 text-white shadow-[0_0_12px_rgba(139,92,246,0.55)] animate-pulse'
                    : 'bg-obsidian-800 border-white/15 text-slate-100 hover:border-accent-400/60'
                }`}
              >
                {isRecording ? 'Press key...' : binding}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
