export const ISAI_LANGUAGES = [
  'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Hindi', 'Punjabi', 'Bengali', 'English',
] as const;

export const ISAI_GENRES = [
  'Melody', 'Romantic', 'Folk', 'Classical', 'Pop', 'Rock', 'Devotional', 'Hip-hop', 'Instrumental',
] as const;

export type MusicLanguage = (typeof ISAI_LANGUAGES)[number];
export type ProviderId = 'audius' | 'jamendo' | 'musicbrainz' | 'itunes' | 'supabase';
export type CatalogCategory = 'songs' | 'artists' | 'albums' | 'playlists';

export interface CatalogSong {
  id: string;
  provider: ProviderId;
  providerId: string;
  title: string;
  artistName: string;
  artistId?: string;
  albumTitle?: string;
  albumId?: string;
  language?: MusicLanguage;
  durationSeconds?: number;
  artworkUrl?: string;
  externalUrl?: string;
  playableAudioUrl?: string;
  playbackKind?: 'full' | 'preview';
  attribution?: string;
  licenseUrl?: string;
  genre?: string;
  releaseDate?: string;
  popularity?: number;
  isPlayable: boolean;
}

export interface CatalogArtist {
  id: string;
  provider: ProviderId;
  providerId: string;
  name: string;
  artworkUrl?: string;
  externalUrl?: string;
  genres: string[];
  popularity?: number;
}

export interface CatalogAlbum {
  id: string;
  provider: ProviderId;
  providerId: string;
  title: string;
  artistName: string;
  artistId?: string;
  artworkUrl?: string;
  externalUrl?: string;
  releaseDate?: string;
  popularity?: number;
  genre?: string;
  songs: CatalogSong[];
}

export interface CatalogPlaylist {
  id: string;
  provider: ProviderId | 'supabase';
  providerId: string;
  title: string;
  description?: string;
  artworkUrl?: string;
  externalUrl?: string;
  ownerName?: string;
  popularity?: number;
  songs: CatalogSong[];
}

export interface CatalogSearchOptions {
  language?: MusicLanguage;
  genre?: string;
  offset?: number;
  limit?: number;
}

export interface ProviderSearchResult {
  songs: CatalogSong[];
  artists: CatalogArtist[];
  albums: CatalogAlbum[];
  playlists: CatalogPlaylist[];
}

export interface ProviderFailure {
  provider: ProviderId;
  message: string;
}

export interface UnifiedSearchResult extends ProviderSearchResult {
  failures: ProviderFailure[];
}

export interface MusicProvider {
  id: ProviderId;
  searchSongs(query: string, options?: CatalogSearchOptions): Promise<CatalogSong[]>;
  searchArtists(query: string, options?: CatalogSearchOptions): Promise<CatalogArtist[]>;
  searchAlbums?(query: string, options?: CatalogSearchOptions): Promise<CatalogAlbum[]>;
  searchPlaylists?(query: string, options?: CatalogSearchOptions): Promise<CatalogPlaylist[]>;
  getPopularArtists?(limit?: number, language?: MusicLanguage): Promise<CatalogArtist[]>;
  getTrendingSongs?(limit?: number, genre?: string): Promise<CatalogSong[]>;
  getRecentlyReleasedSongs?(limit?: number, language?: MusicLanguage): Promise<CatalogSong[]>;
  getAlbum(id: string): Promise<CatalogAlbum | null>;
  getSong?(id: string): Promise<CatalogSong | null>;
  getPlaylist?(id: string): Promise<CatalogPlaylist | null>;
}
