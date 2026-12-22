import { GlanceSettings, OverlayPosition, PlaybackState } from '@/types';
import { getGlanceAPI } from './platform';

export const settingsStorage = {
  async update(partial: Partial<GlanceSettings>): Promise<GlanceSettings> {
    return getGlanceAPI().updateSettings(partial);
  },

  async setPlayback(partial: Partial<PlaybackState>): Promise<PlaybackState> {
    return getGlanceAPI().updatePlayback(partial);
  },

  async restart(): Promise<PlaybackState> {
    return getGlanceAPI().restartPlayback();
  },

  async setOverlayVisible(visible: boolean): Promise<boolean> {
    return getGlanceAPI().setOverlayVisible(visible);
  },

  async toggleOverlayVisibility(): Promise<boolean> {
    return getGlanceAPI().toggleOverlayVisibility();
  },

  async saveOverlayPosition(): Promise<OverlayPosition | null> {
    return getGlanceAPI().saveOverlayPosition();
  },

  async resetOverlayPosition(): Promise<OverlayPosition | null> {
    return getGlanceAPI().resetOverlayPosition();
  },

  subscribe(cb: (settings: GlanceSettings) => void): () => void {
    return getGlanceAPI().onSettingsChanged(cb);
  },

  subscribePlayback(cb: (playback: PlaybackState) => void): () => void {
    return getGlanceAPI().onPlaybackChanged(cb);
  },
};
