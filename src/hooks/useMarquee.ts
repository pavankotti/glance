import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  NaturalSpeakingSettings,
  PauseBoundary,
  PauseMarker,
  SmartPauseEngine,
  SmartPauseSnapshot,
  getPauseDurationForKind,
} from '@/services/naturalSpeaking';

export interface UseMarqueeOptions {
  /** Parsed single-line display text */
  text: string;
  /** Trailing separator inserted between repeated loops */
  separator: string;
  /** Left buffer percentage (0–42) — defines exact initial anchorX = leftBufferPct% of viewport width */
  leftBufferPct: number;
  /** Manual playback toggle (preserves exact pixel offset & pause phase when paused) */
  isPlaying: boolean;
  /** Base speed in pixels per second (before speaking profile multiplier) */
  baseSpeedPxPerSec: number;
  /** Global user speed multiplier */
  speedMultiplier: number;
  /** Incrementing this counter resets cleanly to scrollOffset = 0 (empty left buffer) */
  restartToken: number;
  /** Typography signature — re-measures track & markers while preserving relative progress */
  typographyKey: string;
  /** Optional punctuation boundaries from scriptParser */
  boundaries?: PauseBoundary[];
  /** Natural Speaking settings (decoupled from rendering layout) */
  naturalSpeaking?: NaturalSpeakingSettings;
  /** Optional callback fired on phase changes (cruising/decelerating/paused/accelerating) */
  onPauseStateChange?: (snapshot: SmartPauseSnapshot) => void;
  /** Optional external voice pace factor (future local VAD hook; defaults to 1.0) */
  voicePaceFactor?: number;
}

export interface UseMarqueeResult {
  viewportRef: React.RefObject<HTMLDivElement>;
  trackRef: React.RefObject<HTMLDivElement>;
  leadingCloneRef: React.RefObject<HTMLSpanElement>;
  measureRef: React.RefObject<HTMLSpanElement>;
  copyCount: number;
  resetToStart: () => void;
}

function measurePauseMarkers(
  measureEl: HTMLElement,
  boundaries: PauseBoundary[],
  naturalSpeaking: NaturalSpeakingSettings
): PauseMarker[] {
  if (!boundaries.length) return [];
  const profile = naturalSpeaking.profiles[naturalSpeaking.activeProfile];
  const textNode = measureEl.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return [];

  const maxLen = textNode.textContent?.length ?? 0;
  if (maxLen === 0) return [];

  const range = document.createRange();
  const markers: PauseMarker[] = [];

  for (const b of boundaries) {
    const pauseMs = getPauseDurationForKind(profile, b.kind);
    if (pauseMs <= 0) continue;
    const endIdx = Math.min(b.charEndIndex, maxLen);
    if (endIdx <= 0) continue;
    try {
      range.setStart(textNode, 0);
      range.setEnd(textNode, endIdx);
      const width = range.getBoundingClientRect().width;
      if (Number.isFinite(width) && width > 0) {
        markers.push({
          id: b.id,
          kind: b.kind,
          xOffsetPx: width,
          pauseMs,
        });
      }
    } catch {
      // Skip invalid range bounds safely
    }
  }

  range.detach?.();
  return markers;
}

/**
 * High-precision region-anchored continuous horizontal marquee engine.
 *
 * Coordinate guarantees:
 * - `anchorX = (leftBufferPct / 100) * viewportWidth` is the leftmost X coordinate
 *   of the central Main Reading Region.
 * - `scrollOffset = 0` places the FIRST character of the script directly at `x = anchorX`,
 *   leaving the Left Buffer completely empty on start and restart.
 * - `trackX = anchorX - scrollOffset` moves text continuously leftwards across all regions.
 * - A leading clone positioned at `right: 100%` stays `visibility: hidden` until the
 *   first loop wraps (`scrollOffset >= copyWidth`), then flips `visibility: visible` inside
 *   the same rAF tick — zero jump, zero gap, zero React re-render flash.
 * - Dynamic deceleration, punctuation pauses, and smooth acceleration are delegated to
 *   `SmartPauseEngine` with zero CSS animation restarts.
 */
export function useMarquee({
  text,
  separator,
  leftBufferPct,
  isPlaying,
  baseSpeedPxPerSec,
  speedMultiplier,
  restartToken,
  typographyKey,
  boundaries = [],
  naturalSpeaking,
  onPauseStateChange,
  voicePaceFactor = 1.0,
}: UseMarqueeOptions): UseMarqueeResult {
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const leadingCloneRef = useRef<HTMLSpanElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);

  const [copyCount, setCopyCount] = useState(2);

  // Mutable animation refs — zero per-frame React state updates
  const scrollOffsetRef = useRef(0);
  const anchorXRef = useRef(0);
  const copyWidthRef = useRef(0);
  const hasLoopedRef = useRef(false);
  const isPlayingRef = useRef(isPlaying);
  const baseSpeedRef = useRef(baseSpeedPxPerSec);
  const speedMultRef = useRef(speedMultiplier);
  const leftBufferPctRef = useRef(leftBufferPct);
  const naturalRef = useRef<NaturalSpeakingSettings | undefined>(naturalSpeaking);
  const boundariesRef = useRef<PauseBoundary[]>(boundaries);
  const voicePaceRef = useRef(voicePaceFactor);
  const onPauseStateChangeRef = useRef(onPauseStateChange);
  const lastTimestampRef = useRef<number | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastRestartTokenRef = useRef(restartToken);
  const pauseEngineRef = useRef<SmartPauseEngine>(new SmartPauseEngine());
  const lastReportedPhaseRef = useRef<string>('');
  const lastReportedKindRef = useRef<string>('');

  // Keep latest props synchronized in refs without restarting rAF
  isPlayingRef.current = isPlaying;
  baseSpeedRef.current = Math.max(0, baseSpeedPxPerSec);
  speedMultRef.current = Math.max(0.1, speedMultiplier);
  leftBufferPctRef.current = leftBufferPct;
  naturalRef.current = naturalSpeaking;
  boundariesRef.current = boundaries;
  voicePaceRef.current = voicePaceFactor;
  onPauseStateChangeRef.current = onPauseStateChange;

  const syncLeadingVisibility = () => {
    const leading = leadingCloneRef.current;
    if (!leading) return;
    leading.style.visibility = hasLoopedRef.current ? 'visible' : 'hidden';
  };

  const applyTransform = () => {
    const track = trackRef.current;
    if (!track) return;
    const x = anchorXRef.current - scrollOffsetRef.current;
    track.style.transform = `translate3d(${x}px, 0, 0)`;
    syncLeadingVisibility();
  };

  const reportSnapshot = (snapshot: SmartPauseSnapshot) => {
    const cb = onPauseStateChangeRef.current;
    if (!cb) return;
    const nextKind = snapshot.activeKind ?? '';
    if (
      snapshot.phase !== lastReportedPhaseRef.current ||
      nextKind !== lastReportedKindRef.current
    ) {
      lastReportedPhaseRef.current = snapshot.phase;
      lastReportedKindRef.current = nextKind;
      cb(snapshot);
    }
  };

  const resetToStart = () => {
    scrollOffsetRef.current = 0;
    hasLoopedRef.current = false;
    lastTimestampRef.current = null;
    pauseEngineRef.current.reset();
    if (viewportRef.current) {
      const vw = viewportRef.current.getBoundingClientRect().width;
      anchorXRef.current = (leftBufferPctRef.current / 100) * vw;
    }
    applyTransform();
    reportSnapshot({
      phase: 'cruising',
      activeKind: null,
      remainingPauseMs: 0,
      velocityFactor: 1,
      activeMarkerId: null,
    });
  };

  // Explicit restart token resets to exact Main Reading Region left boundary
  useEffect(() => {
    if (restartToken !== lastRestartTokenRef.current) {
      lastRestartTokenRef.current = restartToken;
      resetToStart();
    }
  }, [restartToken]);

  // Recalculate anchorX immediately when left buffer percentage changes
  useLayoutEffect(() => {
    if (!viewportRef.current) return;
    const vw = viewportRef.current.getBoundingClientRect().width;
    anchorXRef.current = (leftBufferPct / 100) * vw;
    applyTransform();
  }, [leftBufferPct]);

  // Re-measure copy width, anchorX, clone count, and exact punctuation marker offsets
  useLayoutEffect(() => {
    const measure = () => {
      const viewport = viewportRef.current;
      const sample = measureRef.current;
      if (!viewport || !sample) return;

      const viewportWidth = viewport.getBoundingClientRect().width;
      anchorXRef.current = (leftBufferPctRef.current / 100) * viewportWidth;

      const nextCopyWidth = sample.getBoundingClientRect().width;
      if (nextCopyWidth <= 0) {
        applyTransform();
        return;
      }

      const prevCopyWidth = copyWidthRef.current;
      if (prevCopyWidth > 0 && Math.abs(prevCopyWidth - nextCopyWidth) > 0.5) {
        // Keep exact start at 0 before playback progresses; preserve relative position after
        if (scrollOffsetRef.current > 0) {
          const progress = (scrollOffsetRef.current % prevCopyWidth) / prevCopyWidth;
          scrollOffsetRef.current = progress * nextCopyWidth;
        }
      }

      copyWidthRef.current = nextCopyWidth;
      const needed = Math.max(2, Math.ceil(viewportWidth / nextCopyWidth) + 2);
      setCopyCount((prev) => (prev === needed ? prev : needed));

      const nat = naturalRef.current;
      if (nat) {
        const markers = measurePauseMarkers(sample, boundariesRef.current, nat);
        pauseEngineRef.current.setMarkers(markers, nextCopyWidth);
      } else {
        pauseEngineRef.current.setMarkers([], nextCopyWidth);
      }

      applyTransform();
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (viewportRef.current) observer.observe(viewportRef.current);
    if (measureRef.current) observer.observe(measureRef.current);

    return () => {
      observer.disconnect();
    };
  }, [
    text,
    separator,
    typographyKey,
    boundaries,
    naturalSpeaking?.activeProfile,
    naturalSpeaking?.profiles,
  ]);

  // Persistent single rAF loop — never restarts on state/speed/pause changes
  useEffect(() => {
    const step = (timestamp: number) => {
      if (isPlayingRef.current) {
        if (lastTimestampRef.current === null) {
          lastTimestampRef.current = timestamp;
        }
        const dtSeconds = Math.min((timestamp - lastTimestampRef.current) / 1000, 0.05);
        lastTimestampRef.current = timestamp;

        const copyWidth = copyWidthRef.current;
        if (copyWidth > 0 && dtSeconds > 0) {
          const nat = naturalRef.current;
          const profile = nat ? nat.profiles[nat.activeProfile] : null;
          const profileMult = nat?.enabled && profile ? profile.speedMultiplier : 1.0;
          const targetSpeed = baseSpeedRef.current * speedMultRef.current * profileMult;

          const pauseResult = pauseEngineRef.current.step({
            dtSeconds,
            scrollOffsetPx: scrollOffsetRef.current,
            targetSpeedPxPerSec: targetSpeed,
            enabled: Boolean(nat?.enabled),
            smoothTransitions: nat?.smoothTransitions ?? true,
            decelZonePx: profile?.decelZonePx ?? 72,
            accelZonePx: profile?.accelZonePx ?? 58,
            voicePaceFactor: voicePaceRef.current,
          });

          if (pauseResult.velocityPxPerSec > 0) {
            let nextOffset = scrollOffsetRef.current + pauseResult.velocityPxPerSec * dtSeconds;
            if (nextOffset >= copyWidth) {
              nextOffset = nextOffset % copyWidth;
              hasLoopedRef.current = true;
            }
            scrollOffsetRef.current = nextOffset;
            applyTransform();
          }

          reportSnapshot(pauseResult.snapshot);
        }
      } else {
        // Freeze exact offset and remaining pause timer on manual pause
        lastTimestampRef.current = null;
      }

      rafIdRef.current = window.requestAnimationFrame(step);
    };

    rafIdRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, []);

  return {
    viewportRef,
    trackRef,
    leadingCloneRef,
    measureRef,
    copyCount,
    resetToStart,
  };
}
