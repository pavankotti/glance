import React, { useMemo, useState } from 'react';
import {
  AudioWaveform,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Waves,
} from 'lucide-react';
import {
  GlanceSettings,
  NaturalSpeakingSettings,
  PlaybackState,
  SpeakingProfileConfig,
  SpeakingProfileId,
} from '@/types';
import {
  SPEAKING_PROFILE_ORDER,
  SmartPauseSnapshot,
  formatPauseKindLabel,
  getDefaultProfile,
  parseScriptForSpeaking,
} from '@/services/naturalSpeaking';
import { SliderCard, ToggleSwitch } from '@/components/ui';
import { MarqueeTrack } from '@/components/MarqueeTrack';

interface NaturalSpeakingSettingsProps {
  settings: GlanceSettings;
  playback: PlaybackState;
  activeScriptContent: string;
  onUpdateSettings: (patch: Partial<GlanceSettings>) => void;
  onTogglePlay: () => void;
  onRestart: () => void;
}

export const NaturalSpeakingSettingsPanel: React.FC<NaturalSpeakingSettingsProps> = ({
  settings,
  playback,
  activeScriptContent,
  onUpdateSettings,
  onTogglePlay,
  onRestart,
}) => {
  const nat = settings.naturalSpeaking;
  const activeProfile = nat.profiles[nat.activeProfile];

  const [pauseSnapshot, setPauseSnapshot] = useState<SmartPauseSnapshot>({
    phase: 'cruising',
    activeKind: null,
    remainingPauseMs: 0,
    velocityFactor: 1,
    activeMarkerId: null,
  });

  const parsedStats = useMemo(
    () => parseScriptForSpeaking(activeScriptContent).stats,
    [activeScriptContent]
  );

  const updateNatural = (patch: Partial<NaturalSpeakingSettings>) => {
    onUpdateSettings({
      naturalSpeaking: {
        ...nat,
        ...patch,
        profiles: patch.profiles ?? nat.profiles,
      },
    });
  };

  const updateActiveProfile = (patch: Partial<SpeakingProfileConfig>) => {
    updateNatural({
      profiles: {
        ...nat.profiles,
        [nat.activeProfile]: {
          ...activeProfile,
          ...patch,
        },
      },
    });
  };

  const handleResetProfile = () => {
    const defaults = getDefaultProfile(nat.activeProfile);
    updateNatural({
      profiles: {
        ...nat.profiles,
        [nat.activeProfile]: defaults,
      },
    });
  };

  const phaseBadge = useMemo(() => {
    if (!playback.isPlaying) {
      return { label: 'Paused manually', cls: 'bg-amber-500/15 text-amber-200 border-amber-500/30' };
    }
    if (!nat.enabled) {
      return { label: 'Constant speed', cls: 'bg-white/[0.06] text-slate-300 border-white/10' };
    }
    if (pauseSnapshot.phase === 'paused') {
      const kindLabel = formatPauseKindLabel(pauseSnapshot.activeKind);
      return {
        label: kindLabel ? `Pause · ${kindLabel}` : 'Pausing',
        cls: 'bg-accent-600/25 text-accent-200 border-accent-400/45',
      };
    }
    if (pauseSnapshot.phase === 'decelerating') {
      return { label: 'Slowing smoothly', cls: 'bg-sky-500/15 text-sky-200 border-sky-400/35' };
    }
    if (pauseSnapshot.phase === 'accelerating') {
      return { label: 'Resuming smoothly', cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/35' };
    }
    return { label: 'Cruising', cls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25' };
  }, [playback.isPlaying, nat.enabled, pauseSnapshot]);

  const effectivePxPerSec = Math.round(
    settings.baseSpeedPxPerSec *
      settings.speedMultiplier *
      (nat.enabled ? activeProfile.speedMultiplier : 1.0)
  );

  return (
    <div className="flex flex-col gap-4 pb-4">
      {/* Live region-aligned preview with real-time pause phase indicator */}
      <div className="rounded-xl bg-obsidian-950/60 border border-white/[0.08] p-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-200 flex items-center gap-1.5">
              <AudioWaveform className="w-3.5 h-3.5 text-accent-400" />
              Natural Speaking Preview
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border transition-colors ${phaseBadge.cls}`}
            >
              {phaseBadge.label}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono tabular-nums text-slate-400">{effectivePxPerSec} px/s</span>
            <button
              type="button"
              onClick={onRestart}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Restart
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium bg-accent-600 hover:bg-accent-500 text-white transition-colors"
            >
              {playback.isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3 fill-current" />}
              {playback.isPlaying ? 'Pause' : 'Play'}
            </button>
          </div>
        </div>

        <MarqueeTrack
          scriptContent={activeScriptContent}
          settings={settings}
          isPlaying={playback.isPlaying}
          restartToken={playback.restartToken}
          fontScale={0.72}
          height={74}
          showZoneLabels
          onPauseStateChange={setPauseSnapshot}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-0.5">
          <span>
            Detected boundaries:{' '}
            <strong className="text-slate-200 font-mono">{parsedStats.commas}</strong> commas ·{' '}
            <strong className="text-slate-200 font-mono">{parsedStats.semicolons}</strong> clauses ·{' '}
            <strong className="text-slate-200 font-mono">{parsedStats.fullStops}</strong> sentences ·{' '}
            <strong className="text-slate-200 font-mono">{parsedStats.paragraphs}</strong> paragraphs
          </span>
          <span className="text-slate-500">Starts at left edge of Main Reading Region</span>
        </div>
      </div>

      {/* Master toggles */}
      <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-4">
        <ToggleSwitch
          checked={nat.enabled}
          onChange={(enabled) => updateNatural({ enabled })}
          label="Smart Pauses"
          description="Slow down and breathe naturally at punctuation and paragraph breaks"
          icon={<Sparkles className="w-3.5 h-3.5 text-accent-400" />}
        />

        <ToggleSwitch
          checked={nat.smoothTransitions}
          onChange={(smoothTransitions) => updateNatural({ smoothTransitions })}
          label="Smooth Transitions"
          description="Ease velocity down before a pause and accelerate smoothly afterward"
          icon={<Waves className="w-3.5 h-3.5 text-accent-400" />}
          disabled={!nat.enabled}
        />
      </div>

      {/* Speaking Profile Selector */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Speaking Profile
          </h3>
          <button
            type="button"
            onClick={handleResetProfile}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-100 transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset {activeProfile.label}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {SPEAKING_PROFILE_ORDER.map((id: SpeakingProfileId) => {
            const p = nat.profiles[id];
            const isActive = nat.activeProfile === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => updateNatural({ activeProfile: id })}
                className={`text-left rounded-xl p-3.5 border transition-all flex flex-col gap-1.5 ${
                  isActive
                    ? 'bg-accent-600/20 border-accent-400/60 shadow-[0_0_16px_rgba(139,92,246,0.2)]'
                    : 'bg-obsidian-800/65 border-white/[0.08] hover:border-white/[0.16] hover:bg-obsidian-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-semibold ${isActive ? 'text-white' : 'text-slate-200'}`}>
                    {p.label}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono tabular-nums border ${
                      isActive
                        ? 'bg-accent-600/35 border-accent-400/40 text-accent-100'
                        : 'bg-obsidian-950/80 border-white/10 text-slate-400'
                    }`}
                  >
                    {p.speedMultiplier.toFixed(2)}x
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">{p.description}</p>
                <div className="pt-1 flex items-center gap-2 text-[10px] font-mono text-slate-400">
                  <span>, {p.commaPauseMs}ms</span>
                  <span>·</span>
                  <span>. {p.fullStopPauseMs}ms</span>
                  <span>·</span>
                  <span>¶ {p.paragraphPauseMs}ms</span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Customizable Profile Timing Sliders */}
      <section className="flex flex-col gap-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Customize “{activeProfile.label}” Pacing
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <SliderCard
            label="Profile Pace"
            valueLabel={`${activeProfile.speedMultiplier.toFixed(2)}x`}
            value={activeProfile.speedMultiplier}
            min={0.4}
            max={2.4}
            step={0.05}
            onChange={(speedMultiplier) => updateActiveProfile({ speedMultiplier })}
          />
          <SliderCard
            label="Comma Pause"
            valueLabel={`${activeProfile.commaPauseMs}ms`}
            value={activeProfile.commaPauseMs}
            min={0}
            max={1200}
            step={10}
            onChange={(commaPauseMs) => updateActiveProfile({ commaPauseMs })}
          />
          <SliderCard
            label="Full-Stop Pause"
            valueLabel={`${activeProfile.fullStopPauseMs}ms`}
            value={activeProfile.fullStopPauseMs}
            min={0}
            max={2500}
            step={25}
            onChange={(fullStopPauseMs) => updateActiveProfile({ fullStopPauseMs })}
          />
          <SliderCard
            label="Paragraph Pause"
            valueLabel={`${activeProfile.paragraphPauseMs}ms`}
            value={activeProfile.paragraphPauseMs}
            min={0}
            max={4000}
            step={50}
            onChange={(paragraphPauseMs) => updateActiveProfile({ paragraphPauseMs })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SliderCard
            label="Semicolon / Colon"
            valueLabel={`${activeProfile.semicolonPauseMs}ms`}
            value={activeProfile.semicolonPauseMs}
            min={0}
            max={1800}
            step={20}
            onChange={(semicolonPauseMs) => updateActiveProfile({ semicolonPauseMs })}
          />
          <SliderCard
            label="Slowdown Distance"
            valueLabel={`${activeProfile.decelZonePx}px`}
            value={activeProfile.decelZonePx}
            min={20}
            max={160}
            step={4}
            onChange={(decelZonePx) => updateActiveProfile({ decelZonePx })}
          />
          <SliderCard
            label="Resume Ramp"
            valueLabel={`${activeProfile.accelZonePx}px`}
            value={activeProfile.accelZonePx}
            min={20}
            max={140}
            step={4}
            onChange={(accelZonePx) => updateActiveProfile({ accelZonePx })}
          />
        </div>
      </section>

      {/* Future Voice-Aware Architecture note */}
      <div className="rounded-xl bg-obsidian-950/60 border border-white/[0.07] px-4 py-3 flex items-center gap-3">
        <MicOff className="w-4 h-4 text-slate-400 shrink-0" />
        <p className="text-[11px] text-slate-400 leading-relaxed">
          <strong className="text-slate-300">Voice-aware ready:</strong> The engine exposes a decoupled{' '}
          <code className="font-mono text-accent-300">VoiceActivityProvider</code> adapter for future local
          speech-pace detection and silence hold. Microphone access is intentionally disabled in this version.
        </p>
      </div>
    </div>
  );
};
