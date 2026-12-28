import { audiusProvider } from './audius';
import { itunesProvider } from './itunes';
import { jamendoProvider } from './jamendo';
import { musicBrainzProvider } from './musicbrainz';
import { CatalogAlbum, CatalogArtist, CatalogPlaylist, CatalogSearchOptions, CatalogSong, CatalogCategory, MusicLanguage, MusicProvider, ProviderFailure, ProviderSearchResult, UnifiedSearchResult } from './types';
import { safeError } from './http';
import { searchMyPlaylists } from '@/services/supabase';

export * from './types';
export { createITunesProvider, itunesProvider } from './itunes';
export { audiusProvider, jamendoProvider, musicBrainzProvider };

const providers: MusicProvider[] = [audiusProvider, jamendoProvider, musicBrainzProvider, itunesProvider];
const metadataCache = new Map<string, { expiresAt: number; data: ProviderSearchResult }>();
const CACHE_TTL: Partial<Record<MusicProvider['id'], number>> = { musicbrainz: 300_000 };
type SearchPlaylistRow = {
  id: string;
  title: string;
  description: string;
  artwork_url: string | null;
  playlist_songs?: {
    song_id: string;
    position: number;
    songs?: {
      title?: string;
      artwork_url?: string | null;
      audio_url?: string | null;
      artists?: { name?: string } | null;
      albums?: { title?: string } | null;
    } | null;
  }[];
};

async function cachedSearch(provider: MusicProvider, query: string, options: CatalogSearchOptions, category: CatalogCategory): Promise<ProviderSearchResult> {
  const key = `${provider.id}:${category}:${JSON.stringify(options)}:${query.trim().toLowerCase()}`;
  const ttl = CACHE_TTL[provider.id] ?? 0;
  const cached = metadataCache.get(key);
  if (ttl && cached && cached.expiresAt > Date.now()) return cached.data;
  const songs = category === 'songs' ? await provider.searchSongs(query, options) : [];
  const artists = category === 'artists' ? await provider.searchArtists(query, options) : [];
  const albums = category === 'albums' && provider.searchAlbums ? await provider.searchAlbums(query, options) : [];
  const playlists = category === 'playlists' && provider.searchPlaylists ? await provider.searchPlaylists(query, options) : [];
  const albumMap = new Map<string, CatalogAlbum>();
  for (const item of songs) {
    if (!item.albumId && !item.albumTitle) continue;
    const albumId = item.albumId ?? `${item.providerId}:album:${item.albumTitle}`;
    if (!albumMap.has(albumId)) albumMap.set(albumId, {
      id: `${provider.id}:${albumId}`, provider: provider.id, providerId: albumId,
      title: item.albumTitle ?? 'Album', artistName: item.artistName, artistId: item.artistId,
      artworkUrl: item.artworkUrl, externalUrl: item.externalUrl, songs: [],
    });
    albumMap.get(albumId)?.songs.push(item);
  }
  const data = { songs, artists, albums: albums.length ? albums : [...albumMap.values()], playlists };
  if (ttl) metadataCache.set(key, { expiresAt: Date.now() + ttl, data });
  return data;
}

export async function searchMusicCatalogue(query: string, searchOptions: CatalogSearchOptions & { category?: CatalogCategory } = {}): Promise<UnifiedSearchResult> {
  const normalized = query.trim();
  if (!normalized) return { songs: [], artists: [], albums: [], playlists: [], failures: [] };
  const { category = 'songs', ...options } = searchOptions;
  const settled = await Promise.all(providers.map(async (provider) => {
    try {
      return { provider: provider.id, data: await cachedSearch(provider, normalized, options, category) };
    } catch (error) {
      return { provider: provider.id, error: safeError(error) };
    }
  }));
  const songs: CatalogSong[] = [];
  const artists: CatalogArtist[] = [];
  const albums: CatalogAlbum[] = [];
  const playlists: CatalogPlaylist[] = [];
  const failures: ProviderFailure[] = [];
  for (const result of settled) {
    if (result.error) failures.push({ provider: result.provider, message: result.error });
    else if (result.data) {
      songs.push(...result.data.songs);
      artists.push(...result.data.artists);
      albums.push(...result.data.albums);
      playlists.push(...result.data.playlists);
    }
  }
  if (category === 'playlists') {
    try {
      const rows = await searchMyPlaylists(normalized, options.offset, options.limit) as SearchPlaylistRow[];
      playlists.push(...rows.map((row) => ({
        id: `supabase:${row.id}`, provider: 'supabase' as const, providerId: row.id,
        title: row.title, description: row.description, artworkUrl: row.artwork_url ?? undefined,
        songs: (row.playlist_songs ?? []).map((entry) => ({
          id: `supabase:${entry.song_id}`, provider: 'supabase' as const, providerId: entry.song_id,
          title: entry.songs?.title ?? 'Unavailable song', artistName: entry.songs?.artists?.name ?? 'Unknown artist',
          albumTitle: entry.songs?.albums?.title, artworkUrl: entry.songs?.artwork_url ?? undefined,
          playableAudioUrl: entry.songs?.audio_url ?? undefined, isPlayable: Boolean(entry.songs?.audio_url),
        })),
      })));
    } catch (error) {
      failures.push({ provider: 'musicbrainz', message: `Your saved playlists: ${safeError(error)}` });
    }
  }
  if (options.genre) {
    const matches = (value?: string) => value?.toLocaleLowerCase().includes(options.genre!.toLocaleLowerCase());
    return {
      songs: songs.filter((item) => matches(item.genre)), artists: artists.filter((item) => item.genres.some((genre) => matches(genre))),
      albums: albums.filter((item) => matches(item.genre) || item.songs.some((song) => matches(song.genre))),
      playlists: playlists.filter((item) => item.songs.some((song) => matches(song.genre))), failures,
    };
  }
  return { songs, artists, albums, playlists, failures };
}

export async function getCatalogueAlbum(providerId: MusicProvider['id'], id: string) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider) throw new Error(`Unsupported music provider: ${providerId}`);
  try {
    return await provider.getAlbum(id);
  } catch (error) {
    throw new Error(`${providerId}: ${safeError(error)}`);
  }
}

export async function getCatalogueSong(providerId: MusicProvider['id'], id: string) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider?.getSong) return null;
  try {
    return await provider.getSong(id);
  } catch (error) {
    throw new Error(`${providerId}: ${safeError(error)}`);
  }
}

export async function getCataloguePlaylist(providerId: MusicProvider['id'], id: string) {
  const provider = providers.find((item) => item.id === providerId);
  if (!provider?.getPlaylist) return null;
  try {
    return await provider.getPlaylist(id);
  } catch (error) {
    throw new Error(`${providerId}: ${safeError(error)}`);
  }
}

export const musicProviders = providers.map(({ id }) => id);

export async function getPopularArtists(limit = 12, language?: MusicLanguage) {
  const source = audiusProvider.getPopularArtists;
  if (!source) return [];
  return source(limit, language);
}

export async function getTrendingAudiusSongs(limit = 24) {
  const source = audiusProvider.getTrendingSongs;
  if (!source) return [];
  return source(limit);
}

export async function getAudiusTrendingSongsForLanguage(language: MusicLanguage, limit = 12, genre?: string) {
  const [trending, languageMatches] = await Promise.all([
    audiusProvider.getTrendingSongs?.(100, genre).catch(() => []) ?? Promise.resolve([]),
    audiusProvider.searchSongs('', { language, genre, limit: 50 }),
  ]);
  const playableMatches = languageMatches.filter((song) => song.isPlayable && Boolean(song.playableAudioUrl));
  const matchingIds = new Set(playableMatches.map((song) => song.id));
  const inGlobalTrending = trending.filter((song) => matchingIds.has(song.id));
  const seen = new Set(inGlobalTrending.map((song) => song.id));
  const topLanguageTracks = [...playableMatches]
    .filter((song) => !seen.has(song.id))
    .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
  return [...inGlobalTrending, ...topLanguageTracks].slice(0, limit);
}

export async function getAudiusRecommendationsForLanguage(language: MusicLanguage, limit = 12, genre?: string, offset = 0) {
  const songs = await audiusProvider.searchSongs('', { language, genre, limit, offset });
  return songs.filter((song) => song.isPlayable && Boolean(song.playableAudioUrl));
}

export async function getRecentlyReleasedSongs(limit = 20, language?: MusicLanguage) {
  const source = audiusProvider.getRecentlyReleasedSongs;
  if (!source) return [];
  return source(limit, language);
}
