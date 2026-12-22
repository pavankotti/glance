import React from 'react';
import {
  AlignLeft,
  AlignRight,
  Eye,
  Gauge,
  Layers,
  MousePointerClick,
  Pause,
  Play,
  RotateCcw,
  Space,
  Type,
} from 'lucide-react';
import { GlanceSettings, PlaybackState, RuntimeCapabilities } from '@/types';
import { SliderCard, ToggleSwitch } from '@/components/ui';
import { MarqueeTrack } from '@/components/MarqueeTrack';

interface PlaybackControlsProps {
  settings: GlanceSettings;
  playback: PlaybackState;
  activeScriptContent: string;
  capabilities: RuntimeCapabilities;
  onUpdateSettings: (patch: Partial<GlanceSettings>) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

export const PlaybackControls: React.FC<PlaybackControlsProps> = ({
  settings,
  playback,
  activeScriptContent,
  capabilities,
  onUpdateSettings,
  onTogglePlay,
  onRestart,
}) => {
  const mainRegionWidth = 100 - settings.leftBufferWidth - settings.rightBufferWidth;
  const profileMult = settings.naturalSpeaking.enabled
    ? settings.naturalSpeaking.profiles[settings.naturalSpeaking.activeProfile].speedMultiplier
    : 1.0;
  const pxPerSec = Math.round(settings.baseSpeedPxPerSec * settings.speedMultiplier * profileMult);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Synchronized live three-region preview */}
      <div className="rounded-xl bg-obsidian-950/60 border border-white/[0.08] p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5 font-medium text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                playback.isPlaying ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]' : 'bg-amber-400'
              }`}
            />
            Live Preview — Single Continuous Track
          </span>
          <span className="font-mono tabular-nums">
            {settings.leftBufferWidth}% · {mainRegionWidth}% · {settings.rightBufferWidth}% ({pxPerSec} px/s)
          </span>
        </div>
        <MarqueeTrack
          scriptContent={activeScriptContent}
          settings={settings}
          isPlaying={playback.isPlaying}
          restartToken={playback.restartToken}
          fontScale={0.72}
          height={74}
          showZoneLabels
        />
      </div>

      {/* Primary 3-column controls matching reference visual hierarchy */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SliderCard
          label="Left Buffer"
          valueLabel={`${settings.leftBufferWidth}%`}
          icon={<AlignLeft className="w-3.5 h-3.5" />}
          value={settings.leftBufferWidth}
          min={5}
          max={42}
          step={1}
          onChange={(leftBufferWidth) => onUpdateSettings({ leftBufferWidth })}
          preview={
            <span
              className="text-xs truncate block"
              style={{ opacity: settings.bufferOpacity, color: settings.textColor }}
            >
              Previous content...
            </span>
          }
        />

        <SliderCard
          label="Scroll Speed"
          valueLabel={`${settings.speedMultiplier.toFixed(1)}x`}
          icon={<Gauge className="w-3.5 h-3.5" />}
          value={settings.speedMultiplier}
          min={0.2}
          max={4.0}
          step={0.1}
          onChange={(speedMultiplier) => onUpdateSettings({ speedMultiplier })}
          preview={
            <span className="text-xs font-semibold truncate block" style={{ color: settings.textColor }}>
              Main reading focus...
            </span>
          }
        />

        <SliderCard
          label="Right Buffer"
          valueLabel={`${settings.rightBufferWidth}%`}
          icon={<AlignRight className="w-3.5 h-3.5" />}
          value={settings.rightBufferWidth}
          min={5}
          max={42}
          step={1}
          onChange={(rightBufferWidth) => onUpdateSettings({ rightBufferWidth })}
          preview={
            <span
              className="text-xs truncate block"
              style={{ opacity: settings.bufferOpacity, color: settings.textColor }}
            >
              Upcoming content...
            </span>
          }
        />
      </div>

      {/* Secondary 3-column tuning cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <SliderCard
          label="Font Size"
          valueLabel={`${settings.fontSize}px`}
          icon={<Type className="w-3.5 h-3.5" />}
          value={settings.fontSize}
          min={14}
          max={72}
          step={1}
          onChange={(fontSize) => onUpdateSettings({ fontSize })}
        />

        <SliderCard
          label="Buffer Opacity"
          valueLabel={`${Math.round(settings.bufferOpacity * 100)}%`}
          icon={<Eye className="w-3.5 h-3.5" />}
          value={Math.round(settings.bufferOpacity * 100)}
          min={5}
          max={90}
          step={1}
          onChange={(val) => onUpdateSettings({ bufferOpacity: Number((val / 100).toFixed(2)) })}
        />

        <SliderCard
          label="Letter Spacing"
          valueLabel={`${settings.letterSpacing.toFixed(1)}px`}
          icon={<Space className="w-3.5 h-3.5" />}
          value={settings.letterSpacing}
          min={-1}
          max={12}
          step={0.5}
          onChange={(letterSpacing) => onUpdateSettings({ letterSpacing })}
        />
      </div>

      {/* Bottom Transport & Window Toggles Bar */}
      <div className="mt-auto rounded-xl bg-obsidian-800/75 border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <ToggleSwitch
            checked={settings.alwaysOnTop}
            onChange={(alwaysOnTop) => onUpdateSettings({ alwaysOnTop })}
            label="Always on Top"
            icon={<Layers className="w-3.5 h-3.5 text-accent-400" />}
            disabled={!capabilities.isElectron}
          />
          <ToggleSwitch
            checked={settings.clickThrough}
            onChange={(clickThrough) => onUpdateSettings({ clickThrough })}
            label="Click-Through"
            icon={<MousePointerClick className="w-3.5 h-3.5 text-accent-400" />}
            disabled={!capabilities.isElectron}
          />
          <ToggleSwitch
            checked={!playback.isPlaying}
            onChange={() => onTogglePlay()}
            label="Paused"
          />
          <ToggleSwitch
            checked={settings.naturalSpeaking.enabled}
            onChange={(enabled) =>
              onUpdateSettings({
                naturalSpeaking: { ...settings.naturalSpeaking, enabled },
              })
            }
            label="Smart Pauses"
          />
        </div>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-accent-600 to-accent-500 hover:from-accent-500 hover:to-accent-400 shadow-[0_6px_18px_rgba(124,58,237,0.42)] transition-all active:scale-[0.98]"
          >
            {playback.isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-current" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-current" />
                Start / Resume
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
