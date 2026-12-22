export type SpeakingProfileId = 'relaxed' | 'conversational' | 'energetic';

export type PauseBoundaryKind = 'comma' | 'semicolon' | 'fullStop' | 'paragraph';

export interface SpeakingProfileConfig {
  id: SpeakingProfileId;
  label: string;
  description: string;
  speedMultiplier: number; // 0.3 to 3.0
  commaPauseMs: number; // 0 to 1500
  semicolonPauseMs: number; // 0 to 2000
  fullStopPauseMs: number; // 0 to 3000
  paragraphPauseMs: number; // 0 to 4500
  decelZonePx: number; // Distance before punctuation to ramp down
  accelZonePx: number; // Distance after punctuation to ramp back up
}

export interface NaturalSpeakingSettings {
  enabled: boolean; // Smart Pauses master toggle
  smoothTransitions: boolean; // Smooth deceleration/acceleration around pauses
  activeProfile: SpeakingProfileId;
  profiles: Record<SpeakingProfileId, SpeakingProfileConfig>;
}

export interface PauseBoundary {
  id: string;
  kind: PauseBoundaryKind;
  /** Inclusive end character index inside displayText where the punctuation completes */
  charEndIndex: number;
  /** Trigger character index (start of punctuation sequence) */
  charStartIndex: number;
  /** Raw matched punctuation token for debugging/summary */
  token: string;
}

export interface ParsedScript {
  /** Normalized single-line display text used on the continuous track */
  displayText: string;
  boundaries: PauseBoundary[];
  stats: {
    commas: number;
    semicolons: number;
    fullStops: number;
    paragraphs: number;
  };
}

export interface PauseMarker {
  id: string;
  kind: PauseBoundaryKind;
  /** Pixel offset relative to start of one script copy */
  xOffsetPx: number;
  pauseMs: number;
}

export type PausePhase = 'cruising' | 'decelerating' | 'paused' | 'accelerating';

export interface SmartPauseSnapshot {
  phase: PausePhase;
  activeKind: PauseBoundaryKind | null;
  remainingPauseMs: number;
  velocityFactor: number; // 0.0 to 1.0
  activeMarkerId: string | null;
}

export interface VoiceSignalSnapshot {
  isSpeaking: boolean;
  estimatedWpm: number | null;
  silenceDurationMs: number;
  confidence: number;
  timestamp: number;
}

export interface VoiceActivityProvider {
  readonly kind: 'none' | 'local-vad';
  isSupported(): boolean;
  start(): Promise<void>;
  stop(): Promise<void>;
  getSnapshot(): VoiceSignalSnapshot;
  subscribe(listener: (snapshot: VoiceSignalSnapshot) => void): () => void;
}
