import { VoiceActivityProvider, VoiceSignalSnapshot } from './types';

/**
 * Future Voice-Aware Architecture (NO microphone access in v1).
 *
 * When local speech detection is introduced in a future release (e.g. WebAudio RMS
 * or an offline VAD model), implement `VoiceActivityProvider` and feed its snapshots
 * into `adaptPaceFromVoice()` without modifying the marquee renderer.
 */
export interface VoicePaceAdaptation {
  /** Multiplier applied on top of profile target velocity (0.0 to 1.6) */
  paceFactor: number;
  /** Optional hold signal when extended silence is detected */
  suggestHold: boolean;
}

const SILENT_SNAPSHOT: VoiceSignalSnapshot = {
  isSpeaking: false,
  estimatedWpm: null,
  silenceDurationMs: 0,
  confidence: 0,
  timestamp: 0,
};

export class NoopVoiceActivityProvider implements VoiceActivityProvider {
  public readonly kind = 'none' as const;

  public isSupported(): boolean {
    return false;
  }

  public async start(): Promise<void> {
    // Intentionally a no-op: microphone access is disabled in this version.
  }

  public async stop(): Promise<void> {
    // Intentionally a no-op.
  }

  public getSnapshot(): VoiceSignalSnapshot {
    return { ...SILENT_SNAPSHOT, timestamp: Date.now() };
  }

  public subscribe(_listener: (snapshot: VoiceSignalSnapshot) => void): () => void {
    return () => undefined;
  }
}

/**
 * Pure policy mapping a future local VAD signal onto a smooth pace multiplier.
 */
export function adaptPaceFromVoice(
  snapshot: VoiceSignalSnapshot,
  baselineWpm = 140,
  silenceHoldThresholdMs = 1600
): VoicePaceAdaptation {
  if (snapshot.confidence < 0.45) {
    return { paceFactor: 1.0, suggestHold: false };
  }
  if (!snapshot.isSpeaking && snapshot.silenceDurationMs >= silenceHoldThresholdMs) {
    return { paceFactor: 0.0, suggestHold: true };
  }
  if (snapshot.estimatedWpm !== null && snapshot.estimatedWpm > 40) {
    const ratio = snapshot.estimatedWpm / Math.max(60, baselineWpm);
    return {
      paceFactor: Math.max(0.55, Math.min(1.5, Number(ratio.toFixed(2)))),
      suggestHold: false,
    };
  }
  return { paceFactor: 1.0, suggestHold: false };
}
