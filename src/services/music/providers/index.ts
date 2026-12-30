import { audiusProvider } from './audius';
import { itunesProvider } from './itunes';
import { jamendoProvider } from './jamendo';
import { musicBrainzProvider } from './musicbrainz';
import { CatalogAlbum, CatalogArtist, CatalogPlaylist, CatalogSearchOptions, CatalogSong, CatalogCategory, MusicLanguage, MusicProvider, ProviderFailure, ProviderSearchResult, ProviderSearchStatus, SearchAdapter, SearchMode, SearchTrack, UnifiedSearchResult } from './types';
import { safeError } from './http';
import { searchCatalogueSongs, searchMyPlaylists } from '@/services/supabase';

export * from './types';
export { createITunesProvider, itunesProvider } from './itunes';
export { audiusProvider, jamendoProvider, musicBrainzProvider };

const providers: MusicProvider[] = [audiusProvider, jamendoProvider, musicBrainzProvider, itunesProvider];
const metadataCache = new Map<string, { expiresAt: number; data: ProviderSearchResult }>();
const CACHE_TTL: Partial<Record<MusicProvider['id'], number>> = { musicbrainz: 300_000 };
const OPEN_SOURCE_IDS = new Set(['audius', 'jamendo']);
const SEARCH_CACHE_TTL = 30_000;
const searchCache = new Map<string, { expiresAt: number; data: UnifiedSearchResult }>();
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

type SearchOptions = CatalogSearchOptions & {
  category?: CatalogCategory;
  mode?: SearchMode;
  cursors?: Record<string, string>;
  strictLanguage?: boolean;
};

const TAMIL_DIRECTOR_QUERY_ALIASES: readonly (readonly string[])[] = [
  ['A.R. Rahman', 'A R Rahman', 'AR Rahman', 'Allah Rakha Rahman', 'ஏ.ஆர்.ரஹ்மான்'],
  ['Ilaiyaraaja', 'Ilayaraja', 'Ilaiyaraja', 'இளையராஜா'],
  ['Yuvan Shankar Raja', 'Yuvan', 'யுவன் சங்கர் ராஜா'],
  ['Anirudh Ravichander', 'Anirudh', 'அனிருத்'],
  ['Harris Jayaraj', 'Harris', 'ஹாரிஸ் ஜெயராஜ்'],
  ['Santhosh Narayanan', 'Santhosh', 'சந்தோஷ் நாராயணன்'],
  ['G.V. Prakash Kumar', 'GV Prakash', 'ஜி வி பிரகாஷ்'],
  ['D. Imman', 'Imman', 'டி இமான்'],
  ['Vidyasagar', 'வித்யாசாகர்'],
  ['Deva', 'தேவா'],
];

function normalizedText(value: string) {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function expandMusicSearchQueries(query: string, language?: MusicLanguage) {
  const original = query.trim();
  const variants = new Set([original]);
  if (language !== 'Tamil' || !original) return [...variants];
  variants.add(`${original} Tamil`);
  variants.add(`${original} தமிழ்`);
  variants.add(`${original} Kollywood`);
  const normalizedQuery = normalizedText(original);
  for (const aliases of TAMIL_DIRECTOR_QUERY_ALIASES) {
    if (normalizedQuery.length >= 3 && aliases.some((alias) => {
      const normalizedAlias = normalizedText(alias);
      return normalizedQuery.includes(normalizedAlias) || normalizedAlias.includes(normalizedQuery);
    })) {
      for (const alias of aliases) variants.add(alias);
    }
  }
  return [...variants].slice(0, 12);
}

function toSearchTrack(song: CatalogSong): SearchTrack {
  return {
    id: song.id,
    source: song.provider,
    providerId: song.providerId,
    title: song.title,
    artist: song.artistName,
    language: song.language ?? null,
    duration: song.durationSeconds ?? null,
    streamUrl: song.playableAudioUrl ?? null,
    artworkUrl: song.artworkUrl ?? null,
    albumTitle: song.albumTitle,
    genre: song.genre,
    releaseDate: song.releaseDate,
    popularity: song.popularity,
    playbackKind: song.playbackKind,
    metadataText: song.metadataText,
  };
}

function toCatalogSong(track: SearchTrack): CatalogSong {
  return {
    id: track.id,
    provider: track.source,
    providerId: track.providerId ?? track.id,
    title: track.title,
    artistName: track.artist,
    albumTitle: track.albumTitle,
    language: track.language,
    durationSeconds: track.duration ?? undefined,
    playableAudioUrl: track.streamUrl ?? undefined,
    artworkUrl: track.artworkUrl ?? undefined,
    genre: track.genre,
    releaseDate: track.releaseDate,
    popularity: track.popularity,
    playbackKind: track.playbackKind,
    metadataText: track.metadataText,
    isPlayable: Boolean(track.streamUrl?.startsWith('https://')),
  };
}

function offsetsFromCursor(cursor: string | undefined, variantCount: number, fallbackOffset: number): (number | null)[] {
  if (cursor) {
    try {
      const parsed: unknown = JSON.parse(cursor);
      if (Array.isArray(parsed) && parsed.length === variantCount) {
        return parsed.map((value) => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : null);
      }
      if (typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0) return Array(variantCount).fill(parsed);
    } catch {
      const numeric = Number(cursor);
      if (Number.isFinite(numeric) && numeric >= 0) return Array(variantCount).fill(numeric);
    }
  }
  return Array(variantCount).fill(Math.max(0, fallbackOffset));
}

function searchTrackQuality(track: SearchTrack) {
  return (track.streamUrl?.startsWith('https://') ? 100 : 0)
    + (track.playbackKind === 'full' ? 25 : 0)
    + (track.artworkUrl ? 5 : 0)
    + (track.duration ? 1 : 0)
    + Math.min(track.popularity ?? 0, 1_000_000) / 1_000_000_000;
}

export function dedupeSearchTracks(tracks: SearchTrack[]) {
  const unique: SearchTrack[] = [];
  for (const candidate of tracks) {
    const title = normalizedText(candidate.title);
    const artist = normalizedText(candidate.artist);
    const duplicateIndex = unique.findIndex((current) =>
      normalizedText(current.title) === title
      && normalizedText(current.artist) === artist
      && (!current.duration || !candidate.duration || Math.abs(current.duration - candidate.duration) <= 12),
    );
    if (duplicateIndex < 0) unique.push(candidate);
    else if (searchTrackQuality(candidate) > searchTrackQuality(unique[duplicateIndex])) unique[duplicateIndex] = candidate;
  }
  return unique;
}

export function mergeSearchSongs(existing: CatalogSong[], incoming: CatalogSong[]) {
  return dedupeSearchTracks([...existing, ...incoming].map(toSearchTrack)).map(toCatalogSong);
}

export function registerSearchAdapter(adapter: SearchAdapter) {
  registeredSearchAdapters.set(adapter.id, adapter);
  return () => {
    if (registeredSearchAdapters.get(adapter.id) === adapter) registeredSearchAdapters.delete(adapter.id);
  };
}

const providerSearchAdapters = providers.filter((provider) => OPEN_SOURCE_IDS.has(provider.id)).map((provider): SearchAdapter => ({
  id: provider.id,
  modes: OPEN_SOURCE_IDS.has(provider.id) ? ['open', 'federated'] : ['federated'],
  async searchSongs(query, options) {
    const limit = Math.max(1, options.limit ?? 20);
    const fallbackOffset = Math.max(0, options.offset ?? 0);
    const variants = expandMusicSearchQueries(query, options.language);
    const offsets = offsetsFromCursor(options.cursor, variants.length, fallbackOffset);
    const settled = await Promise.allSettled(variants.map(async (variant, index) => {
      const offset = offsets[index];
      if (offset === null) return { items: [] as CatalogSong[], hasMore: false };
      if (provider.searchSongsPage) {
        return provider.searchSongsPage(variant, { ...options, offset, limit });
      }
      const items = await provider.searchSongs(variant, { ...options, offset, limit });
      return { items, hasMore: items.length >= limit };
    }));
    const items: CatalogSong[] = [];
    const errors: string[] = [];
    const nextOffsets = [...offsets];
    for (let index = 0; index < settled.length; index += 1) {
      const result = settled[index];
      if (result.status === 'rejected') errors.push(safeError(result.reason));
      else {
        items.push(...result.value.items);
        nextOffsets[index] = result.value.hasMore && offsets[index] !== null ? offsets[index]! + limit : null;
      }
    }
    if (!items.length && errors.length) throw new Error(errors.join('; '));
    const tracks = items
      .filter((song) => song.isPlayable && song.playableAudioUrl?.startsWith('https://'))
      .map(toSearchTrack)
      .filter((track) => {
        if (!options.language) return true;
        const value = track.language?.trim().toLocaleLowerCase();
        if (!value || value === 'unknown') return !options.strictLanguage;
        return value === options.language.toLocaleLowerCase();
      });
    return {
      tracks,
      nextCursor: nextOffsets.some((offset) => offset !== null) ? JSON.stringify(nextOffsets) : null,
      hasMore: nextOffsets.some((offset) => offset !== null),
      error: errors.length ? errors.join('; ') : undefined,
    };
  },
}));

const registeredSearchAdapters = new Map<string, SearchAdapter>();
for (const adapter of providerSearchAdapters) registeredSearchAdapters.set(adapter.id, adapter);

const localSearchAdapter: SearchAdapter = {
  id: 'supabase',
  modes: ['local'],
  async searchSongs(query, options) {
    const limit = Math.max(1, options.limit ?? 20);
    const variants = expandMusicSearchQueries(query, options.language);
    const fallbackOffset = Math.max(0, options.offset ?? 0);
    const offsets = offsetsFromCursor(options.cursor, variants.length, fallbackOffset);
    const settled = await Promise.allSettled(variants.map((variant, index) => {
      const offset = offsets[index];
      if (offset === null) return Promise.resolve({ rows: [] as Record<string, unknown>[], hasMore: false });
      return searchCatalogueSongs({
      query: variant,
      language: options.language,
      genre: options.genre,
      offset,
      limit,
      strictLanguage: options.strictLanguage,
      });
    }));
    const rows: Record<string, unknown>[] = [];
    const errors: string[] = [];
    const nextOffsets = [...offsets];
    for (let index = 0; index < settled.length; index += 1) {
      const result = settled[index];
      if (result.status === 'rejected') errors.push(safeError(result.reason));
      else {
        rows.push(...result.value.rows);
        nextOffsets[index] = result.value.hasMore && offsets[index] !== null ? offsets[index]! + limit : null;
      }
    }
    if (!rows.length && errors.length) throw new Error(errors.join('; '));
    const tracks = [...new Map(rows.map((row) => [String(row.id), row])).values()].map((row): CatalogSong => {
      const songs = row as {
        id: string; provider: string; provider_song_id: string; title: string; language?: string | null;
        genre?: string | null; duration_seconds?: number; audio_url?: string | null; artwork_url?: string | null;
        release_date?: string | null; artists?: { name?: string } | null; albums?: { title?: string } | null;
      };
      return {
        id: `supabase:${songs.id}`, provider: 'supabase', providerId: songs.provider_song_id,
        title: songs.title, artistName: songs.artists?.name ?? 'Unknown artist', albumTitle: songs.albums?.title,
        language: songs.language ?? null, genre: songs.genre ?? undefined,
        durationSeconds: songs.duration_seconds, playableAudioUrl: songs.audio_url ?? undefined,
        artworkUrl: songs.artwork_url ?? undefined, playbackKind: songs.audio_url ? 'full' : undefined,
        isPlayable: Boolean(songs.audio_url),
      };
    }).filter((song) => song.isPlayable && song.playableAudioUrl?.startsWith('https://'));
    return {
      tracks: tracks.map(toSearchTrack),
      nextCursor: nextOffsets.some((offset) => offset !== null) ? JSON.stringify(nextOffsets) : null,
      hasMore: nextOffsets.some((offset) => offset !== null),
      error: errors.length ? errors.join('; ') : undefined,
    };
  },
};

function adaptersForMode(mode: SearchMode) {
  const values = [...registeredSearchAdapters.values()];
  if (mode === 'local') {
    const local = values.filter((adapter) => adapter.modes.includes('local'));
    return local.some((adapter) => adapter.id === localSearchAdapter.id) ? local : [...local, localSearchAdapter];
  }
  return values.filter((adapter) => adapter.modes.includes(mode));
}

async function searchSongsWithAdapters(query: string, options: SearchOptions): Promise<UnifiedSearchResult> {
  const mode = options.mode ?? 'federated';
  const adapters = adaptersForMode(mode);
  const cursors = options.cursors ?? {};
  const settled = await Promise.allSettled(adapters.map(async (adapter) => ({
    adapter,
    page: await adapter.searchSongs(query, {
      language: options.language,
      genre: options.genre,
      limit: options.limit,
      offset: options.offset,
      cursor: cursors[adapter.id],
      strictLanguage: options.strictLanguage,
    }),
  })));
  const failures: ProviderFailure[] = [];
  const nextCursors: Record<string, string> = {};
  const sourceStatus: ProviderSearchStatus[] = [];
  const allTracks: SearchTrack[] = [];
  for (let index = 0; index < settled.length; index += 1) {
    const result = settled[index];
    const adapter = adapters[index];
    if (result.status === 'rejected') {
      const message = safeError(result.reason);
      failures.push({ provider: adapter.id, message });
      sourceStatus.push({ source: adapter.id, received: 0, unique: 0, hasMore: false, error: message });
      continue;
    }
    const tracks = result.value.page.tracks.map((track) => ({ ...track, source: adapter.id })).filter((track) => {
      if (!track.streamUrl?.startsWith('https://')) return false;
      if (!options.language) return true;
      const language = track.language?.trim().toLocaleLowerCase();
      if (!language || language === 'unknown') return !options.strictLanguage;
      return language === options.language.toLocaleLowerCase();
    });
    const adapterUnique = dedupeSearchTracks(tracks);
    allTracks.push(...adapterUnique);
    if (result.value.page.nextCursor) nextCursors[adapter.id] = result.value.page.nextCursor;
    if (result.value.page.error) failures.push({ provider: adapter.id, message: result.value.page.error });
    sourceStatus.push({ source: adapter.id, received: result.value.page.tracks.length, unique: adapterUnique.length, hasMore: result.value.page.hasMore, error: result.value.page.error });
  }
  const uniqueTracks = dedupeSearchTracks(allTracks)
    .sort((a, b) => searchTrackQuality(b) - searchTrackQuality(a) || (b.popularity ?? 0) - (a.popularity ?? 0));
  for (const status of sourceStatus) {
    status.unique = uniqueTracks.filter((track) => track.source === status.source).length;
  }
  return {
    songs: uniqueTracks.map(toCatalogSong),
    artists: [], albums: [], playlists: [], failures,
    normalizedTracks: uniqueTracks,
    nextCursors,
    sourceStatus,
  };
}

export async function searchMusicCatalogue(query: string, searchOptions: SearchOptions = {}): Promise<UnifiedSearchResult> {
  const normalized = query.trim();
  const empty: UnifiedSearchResult = { songs: [], artists: [], albums: [], playlists: [], failures: [], normalizedTracks: [], nextCursors: {}, sourceStatus: [] };
  if (!normalized) return empty;
  const { category = 'songs', ...options } = searchOptions;
  if (category === 'songs') {
    const cacheKey = JSON.stringify([normalized.toLocaleLowerCase(), options.mode ?? 'federated', options.language, options.genre, options.strictLanguage, options.cursors, options.offset, options.limit]);
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.data;
    const result = await searchSongsWithAdapters(normalized, options);
    if (!result.failures.length) searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL, data: result });
    return result;
  }
  const mode = options.mode ?? 'federated';
  const selectedProviders = providers.filter((provider) => mode === 'federated' || (mode === 'open' && OPEN_SOURCE_IDS.has(provider.id)));
  const settled = await Promise.all(selectedProviders.map(async (provider) => {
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
  const sourceStatus: ProviderSearchStatus[] = [];
  for (const result of settled) {
    if (result.error) {
      failures.push({ provider: result.provider, message: result.error });
      sourceStatus.push({ source: result.provider, received: 0, unique: 0, hasMore: false, error: result.error });
    }
    else if (result.data) {
      songs.push(...result.data.songs);
      artists.push(...result.data.artists);
      albums.push(...result.data.albums);
      playlists.push(...result.data.playlists);
      const count = category === 'artists' ? result.data.artists.length : category === 'albums' ? result.data.albums.length : result.data.playlists.length;
      sourceStatus.push({ source: result.provider, received: count, unique: count, hasMore: count >= (options.limit ?? 20) });
    }
  }
  const playableSongs = songs.filter((song) =>
    song.isPlayable && song.playableAudioUrl?.startsWith('https://'),
  );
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
      sourceStatus.push({ source: 'supabase', received: rows.length, unique: rows.length, hasMore: rows.length >= (options.limit ?? 20) });
    } catch (error) {
      const message = `Your saved playlists: ${safeError(error)}`;
      failures.push({ provider: 'supabase', message });
      sourceStatus.push({ source: 'supabase', received: 0, unique: 0, hasMore: false, error: message });
    }
  }
  if (mode === 'local' && category !== 'playlists') {
    const message = 'Local mode searches the indexed Supabase song catalogue. Local artist and album search is not configured.';
    failures.push({ provider: 'supabase', message });
    sourceStatus.push({ source: 'supabase', received: 0, unique: 0, hasMore: false, error: message });
  }
  if (options.genre) {
    const matches = (value?: string) => value?.toLocaleLowerCase().includes(options.genre!.toLocaleLowerCase());
    return {
      songs: playableSongs.filter((item) => matches(item.genre)), artists: artists.filter((item) => item.genres.some((genre) => matches(genre))),
      albums: albums.filter((item) => matches(item.genre) || item.songs.some((song) => matches(song.genre))),
      playlists: playlists.filter((item) => item.songs.some((song) => matches(song.genre))), failures,
      normalizedTracks: [], nextCursors: {}, sourceStatus,
    };
  }
  return {
    songs: playableSongs, artists, albums, playlists, failures, normalizedTracks: [], nextCursors: {},
    sourceStatus,
  };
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
