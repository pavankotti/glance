import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Info,
  Layers,
  MapPin,
  MousePointerClick,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { GlanceSettings, RuntimeCapabilities } from '@/types';
import { SupportBadge, ToggleSwitch } from '@/components/ui';

interface OverlayControlsProps {
  settings: GlanceSettings;
  capabilities: RuntimeCapabilities;
  onUpdateSettings: (patch: Partial<GlanceSettings>) => void;
  onToggleVisibility: () => void;
  onSavePosition: () => Promise<void>;
  onResetPosition: () => Promise<void>;
}

export const OverlayControls: React.FC<OverlayControlsProps> = ({
  settings,
  capabilities,
  onUpdateSettings,
  onToggleVisibility,
  onSavePosition,
  onResetPosition,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleSavePos = async () => {
    await onSavePosition();
    showToast('Overlay position saved.');
  };

  const handleResetPos = async () => {
    await onResetPosition();
    showToast('Overlay centered beneath top bezel.');
  };

  const capabilityRows = [
    { name: 'Transparent Frameless Overlay', detail: capabilities.transparentWindow },
    { name: 'Always-on-Top Pinning', detail: capabilities.alwaysOnTop },
    { name: 'Drag to Reposition', detail: capabilities.dragMove },
    { name: 'Save & Restore Exact Position', detail: capabilities.repositionAndSave },
    { name: 'Click-Through Passthrough', detail: capabilities.clickThrough },
    { name: 'Global Keyboard Shortcuts', detail: capabilities.globalShortcuts },
  ];

  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Window behavior toggles */}
      <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <ToggleSwitch
          checked={settings.overlayVisible}
          onChange={() => onToggleVisibility()}
          label="Show Floating Overlay"
          description="Toggle the transparent teleprompter bar on your desktop"
          icon={
            settings.overlayVisible ? (
              <Eye className="w-3.5 h-3.5 text-accent-400" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-slate-400" />
            )
          }
        />

        <ToggleSwitch
          checked={settings.hudVisible}
          onChange={(hudVisible) => onUpdateSettings({ hudVisible })}
          label="Overlay Inline Controls"
          description="Show compact hover controls on the overlay (Ctrl + H)"
          icon={<SlidersHorizontal className="w-3.5 h-3.5 text-accent-400" />}
        />

        <ToggleSwitch
          checked={settings.alwaysOnTop}
          onChange={(alwaysOnTop) => onUpdateSettings({ alwaysOnTop })}
          label="Always on Top"
          description={
            capabilities.alwaysOnTop.level === 'supported'
              ? 'Float above video call and presentation windows'
              : capabilities.alwaysOnTop.note
          }
          icon={<Layers className="w-3.5 h-3.5 text-accent-400" />}
          disabled={!capabilities.isElectron}
        />

        <ToggleSwitch
          checked={settings.clickThrough}
          onChange={(clickThrough) => onUpdateSettings({ clickThrough })}
          label="Click-Through Mode"
          description="Pass mouse clicks straight through the overlay to apps behind it"
          icon={<MousePointerClick className="w-3.5 h-3.5 text-accent-400" />}
          disabled={!capabilities.isElectron}
        />
      </div>

      {/* Position management */}
      <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-slate-100 flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-accent-400" />
            Overlay Position
          </span>
          <span className="text-xs text-slate-400 font-mono">
            {settings.savedPosition
              ? `Saved: x=${settings.savedPosition.x}px, y=${settings.savedPosition.y}px`
              : 'No custom position saved yet (defaults below top center)'}
          </span>
          {feedback && <span className="text-xs text-emerald-400">{feedback}</span>}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!capabilities.isElectron || capabilities.repositionAndSave.level === 'unsupported'}
            onClick={handleSavePos}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-accent-600/25 hover:bg-accent-600/40 text-accent-200 border border-accent-500/40 transition-colors disabled:opacity-40"
          >
            <MapPin className="w-3.5 h-3.5" />
            Save Position
          </button>
          <button
            type="button"
            disabled={!capabilities.isElectron || capabilities.repositionAndSave.level === 'unsupported'}
            onClick={handleResetPos}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors disabled:opacity-40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Position
          </button>
        </div>
      </div>

      {/* Live Wayland / XWayland Environment Report */}
      <div className="rounded-xl bg-obsidian-950/65 border border-white/[0.08] p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.07]">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-accent-400" />
            Runtime & Compositor Compatibility
          </span>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-obsidian-800 border border-white/10 text-slate-300">
              {capabilities.desktop}
            </span>
            <span className="px-2 py-0.5 rounded bg-obsidian-800 border border-white/10 text-slate-300">
              session: {capabilities.sessionType}
            </span>
            <span className="px-2 py-0.5 rounded bg-accent-600/20 border border-accent-500/35 text-accent-300">
              backend: {capabilities.ozoneBackend}
            </span>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-white/[0.05]">
          {capabilityRows.map((row) => (
            <div key={row.name} className="py-2.5 flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-xs font-medium text-slate-100">{row.name}</span>
                <span className="text-[11px] text-slate-400 leading-snug">{row.detail.note}</span>
              </div>
              <SupportBadge level={row.detail.level} />
            </div>
          ))}
        </div>

        {capabilities.recommendations.length > 0 && (
          <div className="mt-1 rounded-lg bg-accent-600/10 border border-accent-500/25 p-3 flex flex-col gap-1">
            {capabilities.recommendations.map((rec, i) => (
              <p key={i} className="text-[11px] text-slate-200 leading-relaxed">
                • {rec}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
