import { NaturalSpeakingSettings, PauseBoundaryKind, SpeakingProfileConfig, SpeakingProfileId } from './types';

export const DEFAULT_SPEAKING_PROFILES: Record<SpeakingProfileId, SpeakingProfileConfig> = {
  relaxed: {
    id: 'relaxed',
    label: 'Relaxed',
    description: 'Calm delivery with generous breathing room between thoughts.',
    speedMultiplier: 0.75,
    commaPauseMs: 360,
    semicolonPauseMs: 560,
    fullStopPauseMs: 850,
    paragraphPauseMs: 1450,
    decelZonePx: 92,
    accelZonePx: 72,
  },
  conversational: {
    id: 'conversational',
    label: 'Conversational',
    description: 'Balanced natural cadence suited for demos, Looms, and talks.',
    speedMultiplier: 1.0,
    commaPauseMs: 210,
    semicolonPauseMs: 360,
    fullStopPauseMs: 540,
    paragraphPauseMs: 950,
    decelZonePx: 72,
    accelZonePx: 58,
  },
  energetic: {
    id: 'energetic',
    label: 'Energetic',
    description: 'Brisk, upbeat pace with crisp micro-pauses.',
    speedMultiplier: 1.35,
    commaPauseMs: 110,
    semicolonPauseMs: 190,
    fullStopPauseMs: 290,
    paragraphPauseMs: 520,
    decelZonePx: 52,
    accelZonePx: 42,
  },
};

export const DEFAULT_NATURAL_SPEAKING_SETTINGS: NaturalSpeakingSettings = {
  enabled: true,
  smoothTransitions: true,
  activeProfile: 'conversational',
  profiles: {
    relaxed: { ...DEFAULT_SPEAKING_PROFILES.relaxed },
    conversational: { ...DEFAULT_SPEAKING_PROFILES.conversational },
    energetic: { ...DEFAULT_SPEAKING_PROFILES.energetic },
  },
};

export const SPEAKING_PROFILE_ORDER: SpeakingProfileId[] = [
  'relaxed',
  'conversational',
  'energetic',
];

export function getPauseDurationForKind(
  profile: SpeakingProfileConfig,
  kind: PauseBoundaryKind
): number {
  switch (kind) {
    case 'comma':
      return profile.commaPauseMs;
    case 'semicolon':
      return profile.semicolonPauseMs;
    case 'fullStop':
      return profile.fullStopPauseMs;
    case 'paragraph':
      return profile.paragraphPauseMs;
  }
}

export function getDefaultProfile(id: SpeakingProfileId): SpeakingProfileConfig {
  return { ...DEFAULT_SPEAKING_PROFILES[id] };
}
