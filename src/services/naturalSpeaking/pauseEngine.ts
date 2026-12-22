import { PauseBoundaryKind, PauseMarker, PausePhase, SmartPauseSnapshot } from './types';

export interface PauseStepInput {
  dtSeconds: number;
  scrollOffsetPx: number;
  targetSpeedPxPerSec: number;
  enabled: boolean;
  smoothTransitions: boolean;
  decelZonePx: number;
  accelZonePx: number;
  /** Optional external speed multiplier from future voice adapter (defaults to 1.0) */
  voicePaceFactor?: number;
}

export interface PauseStepResult {
  velocityPxPerSec: number;
  snapshot: SmartPauseSnapshot;
  didFinishPause: boolean;
}

function smoothEase(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  // Cosine ease-in-out for zero-jerk velocity transitions
  return 0.5 - 0.5 * Math.cos(Math.PI * clamped);
}

/** Minimum crawl factor while decelerating into a stop so approaching text never stalls early */
const MIN_APPROACH_FACTOR = 0.22;

/**
 * Pure, DOM-free state machine controlling dynamic teleprompter pacing.
 *
 * Guarantees:
 * - Zero jitter and zero CSS animation restarts.
 * - Cosine ease deceleration entering a punctuation boundary and smooth acceleration exiting it.
 * - Exact scroll position preservation during both automatic and manual pauses.
 * - Each marker triggers at most once per loop pass and resets cleanly on wrap or restart.
 */
export class SmartPauseEngine {
  private markers: PauseMarker[] = [];
  private copyWidth = 0;

  private phase: PausePhase = 'cruising';
  private activeMarkerIndex: number | null = null;
  private remainingPauseMs = 0;
  private accelElapsedPx = 0;
  private accelZonePx = 60;
  private lastTriggeredMarkerIndex = -1;
  private lastOffsetPx = 0;

  public setMarkers(markers: PauseMarker[], copyWidth: number): void {
    this.markers = markers
      .filter((m) => m.pauseMs > 0 && Number.isFinite(m.xOffsetPx))
      .sort((a, b) => a.xOffsetPx - b.xOffsetPx);
    this.copyWidth = copyWidth;

    if (this.activeMarkerIndex !== null && this.activeMarkerIndex >= this.markers.length) {
      this.activeMarkerIndex = null;
      this.phase = 'cruising';
      this.remainingPauseMs = 0;
    }
    if (this.lastTriggeredMarkerIndex >= this.markers.length) {
      this.lastTriggeredMarkerIndex = -1;
    }
  }

  public reset(): void {
    this.phase = 'cruising';
    this.activeMarkerIndex = null;
    this.remainingPauseMs = 0;
    this.accelElapsedPx = 0;
    this.lastTriggeredMarkerIndex = -1;
    this.lastOffsetPx = 0;
  }

  public getSnapshot(): SmartPauseSnapshot {
    const marker =
      this.activeMarkerIndex !== null ? this.markers[this.activeMarkerIndex] ?? null : null;
    return {
      phase: this.phase,
      activeKind: marker?.kind ?? null,
      remainingPauseMs: Math.max(0, Math.round(this.remainingPauseMs)),
      velocityFactor: this.phase === 'paused' ? 0 : 1,
      activeMarkerId: marker?.id ?? null,
    };
  }

  public step(input: PauseStepInput): PauseStepResult {
    const {
      dtSeconds,
      scrollOffsetPx,
      targetSpeedPxPerSec,
      enabled,
      smoothTransitions,
      decelZonePx,
      accelZonePx,
      voicePaceFactor = 1.0,
    } = input;

    const effectiveTargetSpeed = Math.max(0, targetSpeedPxPerSec * voicePaceFactor);

    // Detect seamless loop wrap (offset jumped from near copyWidth back toward 0)
    if (this.copyWidth > 0 && scrollOffsetPx < this.lastOffsetPx - this.copyWidth * 0.4) {
      this.lastTriggeredMarkerIndex = -1;
      if (this.phase !== 'paused') {
        this.phase = 'cruising';
        this.activeMarkerIndex = null;
        this.accelElapsedPx = 0;
      }
    }
    this.lastOffsetPx = scrollOffsetPx;

    // If Smart Pauses are disabled or no markers exist, cruise at constant velocity
    if (!enabled || this.markers.length === 0 || effectiveTargetSpeed <= 0) {
      this.phase = 'cruising';
      this.activeMarkerIndex = null;
      this.remainingPauseMs = 0;
      return {
        velocityPxPerSec: effectiveTargetSpeed,
        snapshot: {
          phase: 'cruising',
          activeKind: null,
          remainingPauseMs: 0,
          velocityFactor: 1,
          activeMarkerId: null,
        },
        didFinishPause: false,
      };
    }

    // 1. Currently holding inside a punctuation pause
    if (this.phase === 'paused' && this.activeMarkerIndex !== null) {
      this.remainingPauseMs -= dtSeconds * 1000;
      const marker = this.markers[this.activeMarkerIndex];
      if (this.remainingPauseMs > 0) {
        return {
          velocityPxPerSec: 0,
          snapshot: {
            phase: 'paused',
            activeKind: marker?.kind ?? null,
            remainingPauseMs: Math.round(this.remainingPauseMs),
            velocityFactor: 0,
            activeMarkerId: marker?.id ?? null,
          },
          didFinishPause: false,
        };
      }

      // Pause complete — smoothly accelerate out if enabled
      this.remainingPauseMs = 0;
      this.lastTriggeredMarkerIndex = this.activeMarkerIndex;
      if (smoothTransitions && accelZonePx > 4) {
        this.phase = 'accelerating';
        this.accelElapsedPx = 0;
        this.accelZonePx = accelZonePx;
      } else {
        this.phase = 'cruising';
        this.activeMarkerIndex = null;
      }

      const startFactor = smoothTransitions ? MIN_APPROACH_FACTOR : 1;
      return {
        velocityPxPerSec: effectiveTargetSpeed * startFactor,
        snapshot: {
          phase: this.phase,
          activeKind: this.phase === 'accelerating' ? (marker?.kind ?? null) : null,
          remainingPauseMs: 0,
          velocityFactor: startFactor,
          activeMarkerId: this.phase === 'accelerating' ? (marker?.id ?? null) : null,
        },
        didFinishPause: true,
      };
    }

    // 2. Smoothly accelerating back to target cruise velocity after a pause
    if (this.phase === 'accelerating') {
      const progress = Math.min(1, this.accelElapsedPx / Math.max(1, this.accelZonePx));
      const factor = MIN_APPROACH_FACTOR + (1 - MIN_APPROACH_FACTOR) * smoothEase(progress);
      const velocity = effectiveTargetSpeed * factor;
      this.accelElapsedPx += velocity * dtSeconds;

      const marker =
        this.activeMarkerIndex !== null ? this.markers[this.activeMarkerIndex] ?? null : null;

      if (progress >= 1) {
        this.phase = 'cruising';
        this.activeMarkerIndex = null;
      }

      return {
        velocityPxPerSec: velocity,
        snapshot: {
          phase: this.phase,
          activeKind: this.phase === 'accelerating' ? (marker?.kind ?? null) : null,
          remainingPauseMs: 0,
          velocityFactor: factor,
          activeMarkerId: this.phase === 'accelerating' ? (marker?.id ?? null) : null,
        },
        didFinishPause: false,
      };
    }

    // 3. Find the next upcoming marker ahead of the current scrollOffset
    let nextIndex: number | null = null;
    for (let i = 0; i < this.markers.length; i += 1) {
      if (i <= this.lastTriggeredMarkerIndex) continue;
      const m = this.markers[i];
      // Allow slight look-behind tolerance so fast frames never skip a marker
      if (m.xOffsetPx >= scrollOffsetPx - 12) {
        nextIndex = i;
        break;
      }
    }

    if (nextIndex !== null) {
      const target = this.markers[nextIndex];
      const distance = target.xOffsetPx - scrollOffsetPx;

      // Crossed into the pause boundary
      if (distance <= 2) {
        this.phase = 'paused';
        this.activeMarkerIndex = nextIndex;
        this.remainingPauseMs = target.pauseMs;
        return {
          velocityPxPerSec: 0,
          snapshot: {
            phase: 'paused',
            activeKind: target.kind,
            remainingPauseMs: Math.round(target.pauseMs),
            velocityFactor: 0,
            activeMarkerId: target.id,
          },
          didFinishPause: false,
        };
      }

      // Within deceleration approach ramp
      if (smoothTransitions && decelZonePx > 4 && distance <= decelZonePx) {
        const approachProgress = 1 - distance / decelZonePx; // 0 far -> 1 at punctuation
        const factor = 1 - (1 - MIN_APPROACH_FACTOR) * smoothEase(approachProgress);
        this.phase = 'decelerating';
        this.activeMarkerIndex = nextIndex;
        return {
          velocityPxPerSec: effectiveTargetSpeed * factor,
          snapshot: {
            phase: 'decelerating',
            activeKind: target.kind,
            remainingPauseMs: 0,
            velocityFactor: factor,
            activeMarkerId: target.id,
          },
          didFinishPause: false,
        };
      }
    }

    // 4. Default cruising velocity
    this.phase = 'cruising';
    this.activeMarkerIndex = null;
    return {
      velocityPxPerSec: effectiveTargetSpeed,
      snapshot: {
        phase: 'cruising',
        activeKind: null,
        remainingPauseMs: 0,
        velocityFactor: 1,
        activeMarkerId: null,
      },
      didFinishPause: false,
    };
  }
}

export function formatPauseKindLabel(kind: PauseBoundaryKind | null): string {
  switch (kind) {
    case 'comma':
      return 'Comma';
    case 'semicolon':
      return 'Clause';
    case 'fullStop':
      return 'Sentence';
    case 'paragraph':
      return 'Paragraph';
    default:
      return '';
  }
}
