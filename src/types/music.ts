import { ImageSource } from 'expo-image';

export type RepeatMode = 'off' | 'all' | 'one';

export interface Artist {
  id: string;
  name: string;
  genre: string;
  language: string;
  monthlyListeners: number;
  image?: ImageSource;
  provider?: string;
  providerId?: string;
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  language: string;
  genre: string;
  durationSec: number;
  plays: number;
  year: number;
  artwork?: ImageSource;
  accentColor: string;
  audioUrl?: string;
  isPlayable?: boolean;
  provider?: string;
  providerId?: string;
  lyrics?: string;
  lyricsLicenseUrl?: string;
  lyricsAttribution?: string;
}

export interface Playlist {
  id: string;
  title: string;
  subtitle: string;
  artwork: ImageSource;
  trackIds: string[];
  accentColor: string;
}

export interface MoodCategory {
  id: string;
  title: string;
  subtitle: string;
  gradient: [string, string];
  filterTag: string;
}
