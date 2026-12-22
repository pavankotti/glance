import React from 'react';
import { SupportLevel } from '@/types';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  icon?: React.ReactNode;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  icon,
}) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group flex items-center gap-3 text-left transition-opacity ${
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
      }`}
    >
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
          checked
            ? 'bg-accent-600 border-accent-400/70 shadow-[0_0_12px_rgba(139,92,246,0.38)]'
            : 'bg-white/10 border-white/15 group-hover:bg-white/15'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
      {(label || description || icon) && (
        <span className="flex flex-col min-w-0">
          {label && (
            <span className="flex items-center gap-1.5 text-sm font-medium text-slate-100">
              {icon}
              {label}
            </span>
          )}
          {description && (
            <span className="text-xs text-slate-400 leading-snug">{description}</span>
          )}
        </span>
      )}
    </button>
  );
};

interface SliderCardProps {
  label: string;
  valueLabel: string;
  icon?: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  preview?: React.ReactNode;
  hint?: string;
}

export const SliderCard: React.FC<SliderCardProps> = ({
  label,
  valueLabel,
  icon,
  value,
  min,
  max,
  step = 1,
  onChange,
  preview,
  hint,
}) => {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));

  return (
    <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-3.5 flex flex-col gap-3 transition-colors hover:border-white/[0.14]">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {icon && <span className="text-accent-400 shrink-0">{icon}</span>}
          <span className="text-xs font-medium text-slate-200 truncate">{label}</span>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-obsidian-950/80 border border-white/10 text-[11px] font-mono tabular-nums text-slate-100 shrink-0">
          {valueLabel}
        </span>
      </div>

      <div className="relative flex items-center py-0.5">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          style={{
            background: `linear-gradient(to right, #8b5cf6 0%, #8b5cf6 ${pct}%, rgba(255,255,255,0.12) ${pct}%, rgba(255,255,255,0.12) 100%)`,
          }}
          className="glance-slider"
        />
      </div>

      {preview && (
        <div className="rounded-lg bg-obsidian-950/75 border border-white/[0.06] px-3 py-1.5 text-center overflow-hidden">
          {preview}
        </div>
      )}

      {hint && <p className="text-[11px] text-slate-400 leading-snug">{hint}</p>}
    </div>
  );
};

interface SupportBadgeProps {
  level: SupportLevel;
}

const LEVEL_STYLES: Record<SupportLevel, { label: string; cls: string }> = {
  supported: {
    label: 'Supported',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  partial: {
    label: 'Partial',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  limited: {
    label: 'Limited',
    cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
  unsupported: {
    label: 'Unsupported',
    cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  },
};

export const SupportBadge: React.FC<SupportBadgeProps> = ({ level }) => {
  const { label, cls } = LEVEL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${cls}`}
    >
      {label}
    </span>
  );
};
