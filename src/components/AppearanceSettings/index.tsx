import React from 'react';
import {
  AlignLeft,
  AlignRight,
  Blend,
  Eye,
  Maximize2,
  Palette,
  RectangleHorizontal,
  Space,
  Sparkles,
  Type,
} from 'lucide-react';
import { FONT_FAMILY_OPTIONS, GlanceSettings, TEXT_COLOR_PRESETS } from '@/types';
import { SliderCard, ToggleSwitch } from '@/components/ui';

interface AppearanceSettingsProps {
  settings: GlanceSettings;
  onUpdateSettings: (patch: Partial<GlanceSettings>) => void;
}

export const AppearanceSettings: React.FC<AppearanceSettingsProps> = ({
  settings,
  onUpdateSettings,
}) => {
  return (
    <div className="flex flex-col gap-5 pb-4">
      {/* Typography section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Type className="w-3.5 h-3.5 text-accent-400" />
          Typography & Color
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-3.5 flex flex-col gap-2.5">
            <label className="text-xs font-medium text-slate-200">Font Family</label>
            <select
              value={settings.fontFamily}
              onChange={(e) => onUpdateSettings({ fontFamily: e.target.value })}
              className="rounded-lg bg-obsidian-950 border border-white/10 focus:border-accent-500/70 focus:outline-none px-3 py-2 text-xs text-slate-100"
            >
              {FONT_FAMILY_OPTIONS.map((opt) => (
                <option key={opt.label} value={opt.value} className="bg-obsidian-900 text-slate-100">
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] text-slate-400">Weight</span>
              <div className="flex gap-1 ml-auto">
                {[400, 500, 600, 700].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onUpdateSettings({ fontWeight: w })}
                    className={`px-2 py-1 rounded text-[11px] font-medium border transition-colors ${
                      settings.fontWeight === w
                        ? 'bg-accent-600/30 border-accent-400/60 text-white'
                        : 'bg-obsidian-950/70 border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-3.5 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-accent-400" />
                Text Color
              </span>
              <span className="text-[11px] font-mono text-slate-400">{settings.textColor}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {TEXT_COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  title={preset.label}
                  onClick={() => onUpdateSettings({ textColor: preset.value })}
                  style={{ backgroundColor: preset.value }}
                  className={`h-7 w-7 rounded-full border-2 transition-transform hover:scale-110 ${
                    settings.textColor.toLowerCase() === preset.value.toLowerCase()
                      ? 'border-accent-400 shadow-[0_0_0_2px_rgba(139,92,246,0.45)]'
                      : 'border-white/20'
                  }`}
                />
              ))}
              <label className="ml-auto inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                Custom
                <input
                  type="color"
                  value={settings.textColor}
                  onChange={(e) => onUpdateSettings({ textColor: e.target.value })}
                  className="h-7 w-7 rounded bg-transparent border border-white/15 cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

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
            label="Letter Spacing"
            valueLabel={`${settings.letterSpacing.toFixed(1)}px`}
            icon={<Space className="w-3.5 h-3.5" />}
            value={settings.letterSpacing}
            min={-1}
            max={12}
            step={0.5}
            onChange={(letterSpacing) => onUpdateSettings({ letterSpacing })}
          />
          <SliderCard
            label="Line Height"
            valueLabel={settings.lineHeight.toFixed(2)}
            value={settings.lineHeight}
            min={1.0}
            max={2.2}
            step={0.05}
            onChange={(lineHeight) => onUpdateSettings({ lineHeight })}
          />
        </div>
      </section>

      {/* Surface & Buffers section */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-accent-400" />
          Overlay Surface & Three-Region Masking
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SliderCard
            label="Overlay Opacity"
            valueLabel={`${Math.round(settings.overlayOpacity * 100)}%`}
            icon={<Blend className="w-3.5 h-3.5" />}
            value={Math.round(settings.overlayOpacity * 100)}
            min={0}
            max={95}
            step={1}
            onChange={(val) => onUpdateSettings({ overlayOpacity: Number((val / 100).toFixed(2)) })}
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
            label="Transition Feather"
            valueLabel={`${settings.featherWidth.toFixed(0)}%`}
            value={settings.featherWidth}
            min={1}
            max={18}
            step={0.5}
            onChange={(featherWidth) => onUpdateSettings({ featherWidth })}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SliderCard
            label="Left Buffer Width"
            valueLabel={`${settings.leftBufferWidth}%`}
            icon={<AlignLeft className="w-3.5 h-3.5" />}
            value={settings.leftBufferWidth}
            min={5}
            max={42}
            step={1}
            onChange={(leftBufferWidth) => onUpdateSettings({ leftBufferWidth })}
          />
          <SliderCard
            label="Right Buffer Width"
            valueLabel={`${settings.rightBufferWidth}%`}
            icon={<AlignRight className="w-3.5 h-3.5" />}
            value={settings.rightBufferWidth}
            min={5}
            max={42}
            step={1}
            onChange={(rightBufferWidth) => onUpdateSettings({ rightBufferWidth })}
          />
          <SliderCard
            label="Corner Radius"
            valueLabel={`${settings.borderRadius}px`}
            icon={<RectangleHorizontal className="w-3.5 h-3.5" />}
            value={settings.borderRadius}
            min={0}
            max={40}
            step={1}
            onChange={(borderRadius) => onUpdateSettings({ borderRadius })}
          />
        </div>

        <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-4">
          <ToggleSwitch
            checked={settings.showRegionDividers}
            onChange={(showRegionDividers) => onUpdateSettings({ showRegionDividers })}
            label="Show Region Dividers"
            description="Subtle vertical hairlines separating left/center/right"
          />
          <ToggleSwitch
            checked={settings.showCenterHighlight}
            onChange={(showCenterHighlight) => onUpdateSettings({ showCenterHighlight })}
            label="Center Reading Highlight"
            description="Soft tint behind the main reading area"
          />
        </div>
      </section>

      {/* Dimensions & Loop Separator */}
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
          <Maximize2 className="w-3.5 h-3.5 text-accent-400" />
          Overlay Dimensions & Loop Separator
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <SliderCard
            label="Overlay Width"
            valueLabel={`${settings.overlayWidth}px`}
            value={settings.overlayWidth}
            min={320}
            max={1920}
            step={10}
            onChange={(overlayWidth) => onUpdateSettings({ overlayWidth })}
          />
          <SliderCard
            label="Overlay Height"
            valueLabel={`${settings.overlayHeight}px`}
            value={settings.overlayHeight}
            min={56}
            max={280}
            step={4}
            onChange={(overlayHeight) => onUpdateSettings({ overlayHeight })}
          />
          <div className="rounded-xl bg-obsidian-800/80 border border-white/[0.08] p-3.5 flex flex-col gap-2">
            <label className="text-xs font-medium text-slate-200">Loop Separator</label>
            <input
              type="text"
              value={settings.separatorText}
              onChange={(e) => onUpdateSettings({ separatorText: e.target.value.slice(0, 24) })}
              placeholder="   •   "
              className="rounded-lg bg-obsidian-950 border border-white/10 focus:border-accent-500/70 focus:outline-none px-3 py-1.5 text-xs font-mono text-slate-100"
            />
            <span className="text-[11px] text-slate-400">Rendered between seamless loop repeats</span>
          </div>
        </div>
      </section>
    </div>
  );
};
