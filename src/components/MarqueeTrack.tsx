import React, { useMemo } from 'react';
import { useMarquee } from '@/hooks/useMarquee';
import { GlanceSettings } from '@/types';
import { DEFAULT_SCRIPT_TEXT } from '@/types';
import {
  SmartPauseSnapshot,
  parseScriptForSpeaking,
} from '@/services/naturalSpeaking';

interface MarqueeTrackProps {
  scriptContent: string;
  settings: GlanceSettings;
  isPlaying: boolean;
  restartToken: number;
  /** Scales typography when used in compact Dashboard preview */
  fontScale?: number;
  height?: number;
  showZoneLabels?: boolean;
  className?: string;
  onPauseStateChange?: (snapshot: SmartPauseSnapshot) => void;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Single continuous horizontal text track anchored to the LEFTMOST edge of the
 * central Main Reading Region:
 *   LEFT BUFFER (empty on start, low opacity once text enters)
 * | MAIN READING REGION (100% visibility, first character starts here)
 * | RIGHT BUFFER (upcoming text, low opacity)
 */
export const MarqueeTrack: React.FC<MarqueeTrackProps> = ({
  scriptContent,
  settings,
  isPlaying,
  restartToken,
  fontScale = 1,
  height,
  showZoneLabels = false,
  className = '',
  onPauseStateChange,
}) => {
  const parsed = useMemo(() => {
    const raw = scriptContent.trim().length > 0 ? scriptContent : DEFAULT_SCRIPT_TEXT;
    return parseScriptForSpeaking(raw);
  }, [scriptContent]);

  const scaledFontSize = Math.max(12, Math.round(settings.fontSize * fontScale));
  const scaledLetterSpacing = settings.letterSpacing * fontScale;
  const separator = settings.separatorText || '   •   ';

  const typographyKey = `${scaledFontSize}:${settings.fontFamily}:${settings.fontWeight}:${scaledLetterSpacing}:${settings.lineHeight}`;

  const { viewportRef, trackRef, leadingCloneRef, measureRef, copyCount } = useMarquee({
    text: parsed.displayText,
    separator,
    leftBufferPct: settings.leftBufferWidth,
    isPlaying,
    baseSpeedPxPerSec: settings.baseSpeedPxPerSec * fontScale,
    speedMultiplier: settings.speedMultiplier,
    restartToken,
    typographyKey,
    boundaries: parsed.boundaries,
    naturalSpeaking: settings.naturalSpeaking,
    onPauseStateChange,
  });

  // Dynamic CSS mask so ONE continuous track fades smoothly across Left Buffer → Main → Right Buffer
  const maskGradient = useMemo(() => {
    const leftEnd = settings.leftBufferWidth;
    const rightStart = 100 - settings.rightBufferWidth;
    const centerWidth = Math.max(12, rightStart - leftEnd);
    const feather = Math.min(settings.featherWidth, centerWidth / 2.2);
    const edgeFade = Math.min(5.5, leftEnd * 0.45, settings.rightBufferWidth * 0.45);
    const buf = settings.bufferOpacity;

    const stops = [
      `rgba(0,0,0,0) 0%`,
      `rgba(0,0,0,${buf}) ${edgeFade.toFixed(1)}%`,
      `rgba(0,0,0,${buf}) ${Math.max(edgeFade, leftEnd - feather * 0.4).toFixed(1)}%`,
      // Reach full crisp opacity right at the start of Main Reading Region so the first char is sharp!
      `rgba(0,0,0,1) ${Math.min(leftEnd + 0.8, leftEnd + feather * 0.15).toFixed(1)}%`,
      `rgba(0,0,0,1) ${(rightStart - feather * 0.55).toFixed(1)}%`,
      `rgba(0,0,0,${buf}) ${Math.min(100 - edgeFade, rightStart + feather * 0.35).toFixed(1)}%`,
      `rgba(0,0,0,${buf}) ${(100 - edgeFade).toFixed(1)}%`,
      `rgba(0,0,0,0) 100%`,
    ];

    return `linear-gradient(to right, ${stops.join(', ')})`;
  }, [
    settings.leftBufferWidth,
    settings.rightBufferWidth,
    settings.featherWidth,
    settings.bufferOpacity,
  ]);

  const rightStart = 100 - settings.rightBufferWidth;
  const bgRgba = hexToRgba(settings.overlayTint, settings.overlayOpacity);
  const borderAlpha = Math.max(0.12, Math.min(0.28, settings.overlayOpacity * 0.35 + 0.08));

  const copies = useMemo(() => Array.from({ length: copyCount }, (_, idx) => idx), [copyCount]);

  return (
    <div
      className={`relative w-full overflow-hidden glance-overlay-shell ${className}`}
      style={{
        height: height ? `${height}px` : '100%',
        borderRadius: `${settings.borderRadius}px`,
        background: `radial-gradient(ellipse at 50% 0%, rgba(139, 92, 246, ${Math.min(
          0.16,
          settings.overlayOpacity * 0.18
        )}), transparent 68%), ${bgRgba}`,
        border: `1px solid rgba(255, 255, 255, ${borderAlpha})`,
        backdropFilter: settings.overlayOpacity > 0.05 ? 'blur(18px)' : 'none',
        WebkitBackdropFilter: settings.overlayOpacity > 0.05 ? 'blur(18px)' : 'none',
      }}
    >
      {/* Fixed central reading zone subtle highlight */}
      {settings.showCenterHighlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 transition-[left,width] duration-150 ease-out"
          style={{
            left: `${settings.leftBufferWidth}%`,
            width: `${100 - settings.leftBufferWidth - settings.rightBufferWidth}%`,
            background:
              'linear-gradient(to bottom, rgba(139,92,246,0.08), rgba(255,255,255,0.035) 50%, rgba(139,92,246,0.08))',
          }}
        />
      )}

      {/* Optional compact region indicator labels (used in Dashboard live previews) */}
      {showZoneLabels && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 inset-x-0 flex text-[10px] font-medium uppercase tracking-wider z-20"
        >
          <span
            className="text-center text-slate-400/80 truncate px-1"
            style={{ width: `${settings.leftBufferWidth}%` }}
          >
            Left Buffer
          </span>
          <span
            className="text-center text-accent-300/90 truncate px-1"
            style={{ width: `${100 - settings.leftBufferWidth - settings.rightBufferWidth}%` }}
          >
            Main Reading
          </span>
          <span
            className="text-center text-slate-400/80 truncate px-1"
            style={{ width: `${settings.rightBufferWidth}%` }}
          >
            Right Buffer
          </span>
        </div>
      )}

      {/* Fixed vertical hairline dividers */}
      {settings.showRegionDividers && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[18%] bottom-[18%] w-px z-10 transition-[left] duration-150 ease-out"
            style={{
              left: `${settings.leftBufferWidth}%`,
              background:
                'linear-gradient(to bottom, transparent, rgba(255,255,255,0.34), transparent)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[18%] bottom-[18%] w-px z-10 transition-[left] duration-150 ease-out"
            style={{
              left: `${rightStart}%`,
              background:
                'linear-gradient(to bottom, transparent, rgba(255,255,255,0.34), transparent)',
            }}
          />
        </>
      )}

      {/* Single continuous masked text viewport */}
      <div
        ref={viewportRef}
        className="relative w-full h-full flex items-center overflow-hidden"
        style={{
          maskImage: maskGradient,
          WebkitMaskImage: maskGradient,
        }}
      >
        {/* Off-screen exact text-node measurement copy (text node must stay singular for Range math) */}
        <span
          ref={measureRef}
          aria-hidden="true"
          className="pointer-events-none absolute invisible whitespace-pre"
          style={{
            fontSize: `${scaledFontSize}px`,
            fontFamily: settings.fontFamily,
            fontWeight: settings.fontWeight,
            letterSpacing: `${scaledLetterSpacing}px`,
            lineHeight: settings.lineHeight,
          }}
        >
          {`${parsed.displayText}${separator}`}
        </span>

        {/* GPU-composited continuous track anchored to left edge of Main Reading Region */}
        <div
          ref={trackRef}
          className="relative flex flex-nowrap items-center whitespace-pre glance-track-gpu"
          style={{
            color: settings.textColor,
            fontSize: `${scaledFontSize}px`,
            fontFamily: settings.fontFamily,
            fontWeight: settings.fontWeight,
            letterSpacing: `${scaledLetterSpacing}px`,
            lineHeight: settings.lineHeight,
          }}
        >
          {/* Leading clone hidden on initial pass so Left Buffer stays completely empty */}
          <span
            ref={leadingCloneRef}
            aria-hidden="true"
            style={{ visibility: 'hidden' }}
            className="pointer-events-none absolute right-full top-0 bottom-0 inline-flex items-center whitespace-pre shrink-0"
          >
            <span>{parsed.displayText}</span>
            <span className="opacity-45 select-none">{separator}</span>
          </span>

          {copies.map((idx) => (
            <span key={idx} className="inline-flex items-center whitespace-pre shrink-0">
              <span>{parsed.displayText}</span>
              <span className="opacity-45 select-none">{separator}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
