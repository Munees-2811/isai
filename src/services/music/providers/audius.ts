import { requestJson } from './http';
import { CatalogAlbum, CatalogArtist, CatalogPlaylist, CatalogSong, CatalogSearchOptions, MusicProvider } from './types';

const API = 'https://api.audius.co/v1';
const AUDIUS_GENRE_MAP: Record<string, string | undefined> = {
  Melody: undefined,
  Romantic: undefined,
  Folk: 'Folk',
  Classical: 'Classical',
  Pop: 'Pop',
  Rock: 'Rock',
  Devotional: 'Devotional',
  'Hip-hop': 'Hip-Hop/Rap',
  Instrumental: undefined,
};

function audiusGenre(genre?: string) {
  if (!genre) return undefined;
  return Object.prototype.hasOwnProperty.call(AUDIUS_GENRE_MAP, genre) ? AUDIUS_GENRE_MAP[genre] : genre;
}

type AudiusEnvelope<T> = { data?: T };
type AudiusTrack = {
  id: string; title?: string; description?: string; tags?: string; mood?: string; language?: string | null;
  user?: { id?: string; name?: string; handle?: string; profile_picture?: { '150x150'?: string; '480x480'?: string } };
  album_name?: string; duration?: number; artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
  permalink?: string; genre?: string; is_stream_gated?: boolean; is_downloadable?: boolean; play_count?: number; release_date?: string;
};

const LANGUAGE_MATCHERS: Record<string, { script?: RegExp; terms: string[] }> = {
  Tamil: {
    script: /[\u0B80-\u0BFF]/,
    terms: ['tamil', 'tamizh', 'kollywood', 'chennai', 'madras', 'anirudh', 'ilaiyaraaja', 'ilayaraja', 'ar rahman', 'a.r. rahman', 'yuvan', 'harris jayaraj', 'santhosh narayanan', 'gv prakash', 'deva', 'vidyasagar', 'imman', 'vijay antony', 'thala', 'thalapathy', 'kuthu', 'gaana', 'carnatic'],
  },
  Telugu: {
    script: /[\u0C00-\u0C7F]/,
    terms: ['telugu', 'tollywood', 'hyderabad', 'thaman', 'devi sri prasad', 'dsp', 'keeravani', 'anirudh', 'sid sriram', 'mickey j meyer'],
  },
  Malayalam: {
    script: /[\u0D00-\u0D7F]/,
    terms: ['malayalam', 'mollywood', 'kerala', 'kochi', 'sushin shyam', 'shaan rahman', 'gopi sundar', 'hesham', 'jakes bejoy'],
  },
  Kannada: {
    script: /[\u0C80-\u0CFF]/,
    terms: ['kannada', 'sandalwood', 'bengaluru', 'bangalore', 'charan raj', 'ravi basrur', 'arjun janya', 'raghu dixit'],
  },
  Hindi: {
    script: /[\u0900-\u097F]/,
    terms: ['hindi', 'bollywood', 'arijit', 'pritam', 'shreya ghoshal', 'sonu nigam', 'atif aslam', 'ar rahman', 'jubin', 'darshan raval', 'vishal-shekhar', 'amit trivedi', 'desi', 'mumbai'],
  },
  Punjabi: {
    script: /[\u0A00-\u0A7F]/,
    terms: ['punjabi', 'punjab', 'bhangra', 'diljit', 'karan aujla', 'ap dhillon', 'sidhu moose', 'shubh', 'guru randhawa', 'ammy virk'],
  },
  Bengali: {
    script: /[\u0980-\u09FF]/,
    terms: ['bengali', 'bangla', 'kolkata', 'rabindra', 'anupam roy', 'arijit'],
  },
};

function matchesLanguage(row: AudiusTrack, language?: string): boolean {
  if (!language || language === 'English') return true;
  const matcher = LANGUAGE_MATCHERS[language];
  if (!matcher) return true;
  const haystack = [
    row.title,
    row.description,
    row.tags,
    row.mood,
    row.album_name,
    row.genre,
    row.user?.name,
    row.user?.handle,
  ]
    .filter(Boolean)
    .join(' ');
  if (matcher.script?.test(haystack)) return true;
  const lower = haystack.toLowerCase();
  return matcher.terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
  });
}
type AudiusUser = { id: string; name?: string; handle?: string; follower_count?: number; profile_picture?: { '480x480'?: string } };
type AudiusPlaylist = { id: string; playlist_name?: string; description?: string; is_album?: boolean; permalink?: string; artwork?: AudiusTrack['artwork']; user?: AudiusUser; tracks?: AudiusTrack[]; release_date?: string; total_play_count?: number; favorite_count?: number };

function baseParams(query: string, options: CatalogSearchOptions = {}) {
  const params = new URLSearchParams({ query, app_name: 'ISAI' });
  params.set('limit', String(options.limit ?? 20));
  params.set('offset', String(options.offset ?? 0));
  if (options.genre) params.set('genre', options.genre);
  const apiKey = process.env.EXPO_PUBLIC_AUDIUS_API_KEY?.trim();
  if (apiKey) params.set('api_key', apiKey);
  return params;
}

function streamUrl(id: string) {
  const params = new URLSearchParams({ app_name: 'ISAI' });
  const apiKey = process.env.EXPO_PUBLIC_AUDIUS_API_KEY?.trim();
  if (apiKey) params.set('api_key', apiKey);
  return `${API}/tracks/${encodeURIComponent(id)}/stream?${params}`;
}

function toSong(row: AudiusTrack, options: CatalogSearchOptions = {}): CatalogSong {
  const gated = row.is_stream_gated === true;
  return {
    id: `audius:${row.id}`, provider: 'audius', providerId: row.id,
    title: row.title ?? 'Untitled', artistName: row.user?.name ?? row.user?.handle ?? 'Unknown artist',
    artistId: row.user?.id, albumTitle: row.album_name,
    language: row.language ?? (options.language && matchesLanguage(row, options.language) ? options.language : null),
    genre: row.genre, metadataText: [row.description, row.tags, row.mood].filter(Boolean).join(' '),
    releaseDate: row.release_date, popularity: row.play_count,
    durationSeconds: row.duration, artworkUrl: row.artwork?.['1000x1000'] ?? row.artwork?.['480x480'] ?? row.artwork?.['150x150'],
    externalUrl: row.permalink ? `https://audius.co${row.permalink}` : undefined,
    playableAudioUrl: gated ? undefined : streamUrl(row.id),
    playbackKind: 'full', attribution: 'via Audius', isPlayable: !gated,
  };
}

function toArtist(row: AudiusUser): CatalogArtist {
  return { id: `audius:${row.id}`, provider: 'audius', providerId: row.id, name: row.name ?? row.handle ?? 'Unknown artist', artworkUrl: row.profile_picture?.['480x480'], externalUrl: row.handle ? `https://audius.co/${row.handle}` : undefined, genres: [], popularity: row.follower_count };
}

export const audiusProvider: MusicProvider = {
  id: 'audius',
  async searchSongs(query, options = {}) {
    return (await this.searchSongsPage?.(query, options))?.items ?? [];
  },
  async searchSongsPage(query, options = {}) {
    const providerGenre = audiusGenre(options.genre);
    const terms = [query, options.language, providerGenre ? undefined : options.genre].filter(Boolean);
    const url = `${API}/tracks/search?${baseParams(terms.join(' '), { ...options, genre: providerGenre })}`;
    const result = await requestJson<AudiusEnvelope<AudiusTrack[]>>(url);
    const rows = result.data ?? [];
    return {
      items: rows
      .filter((row) => {
        if (!options.language) return true;
        const statedLanguage = row.language?.trim().toLocaleLowerCase();
        if (statedLanguage && statedLanguage !== 'unknown') return statedLanguage === options.language.toLocaleLowerCase();
        return !options.strictLanguage || matchesLanguage(row, options.language);
      })
      .map((row) => toSong(row, options)),
      hasMore: rows.length >= (options.limit ?? 20),
    };
  },
  async searchArtists(query, options = {}) {
    const result = await requestJson<AudiusEnvelope<AudiusUser[]>>(`${API}/users/search?${baseParams(query, options)}`);
    return (result.data ?? []).map(toArtist);
  },
  async searchAlbums(query, options = {}) {
    const result = await requestJson<AudiusEnvelope<AudiusPlaylist[]>>(`${API}/playlists/search?${baseParams(query, options)}`);
    return (result.data ?? []).filter((row) => row.is_album).map((row): CatalogAlbum => ({
      id: `audius:${row.id}`, provider: 'audius', providerId: row.id,
      title: row.playlist_name ?? 'Album', artistName: row.user?.name ?? 'Unknown artist', artistId: row.user?.id,
      artworkUrl: row.artwork?.['1000x1000'] ?? row.artwork?.['480x480'], externalUrl: row.permalink ? `https://audius.co${row.permalink}` : undefined,
      releaseDate: row.release_date, popularity: row.total_play_count ?? row.favorite_count, songs: (row.tracks ?? []).map((track) => toSong(track, options)),
    }));
  },
  async searchPlaylists(query, options = {}) {
    const result = await requestJson<AudiusEnvelope<AudiusPlaylist[]>>(`${API}/playlists/search?${baseParams(query, options)}`);
    return (result.data ?? []).filter((row) => !row.is_album).map((row): CatalogPlaylist => ({
      id: `audius:${row.id}`, provider: 'audius', providerId: row.id, title: row.playlist_name ?? 'Playlist',
      description: row.description, artworkUrl: row.artwork?.['1000x1000'] ?? row.artwork?.['480x480'],
      externalUrl: row.permalink ? `https://audius.co${row.permalink}` : undefined, ownerName: row.user?.name,
      popularity: row.total_play_count ?? row.favorite_count, songs: (row.tracks ?? []).map((track) => toSong(track, options)),
    }));
  },
  async getPopularArtists(limit = 12, language) {
    if (!language) {
      const params = new URLSearchParams({ app_name: 'ISAI', limit: String(limit) });
      const result = await requestJson<AudiusEnvelope<AudiusUser[]>>(`${API}/users/top?${params}`);
      return (result.data ?? []).map(toArtist);
    }
    const [usersResult, tracksResult] = await Promise.all([
      requestJson<AudiusEnvelope<AudiusUser[]>>(`${API}/users/search?${baseParams(language, { limit: 25 })}`).catch(() => ({ data: [] as AudiusUser[] })),
      requestJson<AudiusEnvelope<AudiusTrack[]>>(`${API}/tracks/search?${baseParams(language, { limit: 40 })}`).catch(() => ({ data: [] as AudiusTrack[] })),
    ]);
    const byId = new Map<string, CatalogArtist>();
    for (const user of usersResult.data ?? []) {
      const artist = toArtist(user);
      byId.set(artist.id, artist);
    }
    for (const track of tracksResult.data ?? []) {
      if (!matchesLanguage(track, language)) continue;
      const user = track.user;
      if (!user?.id || byId.has(`audius:${user.id}`)) continue;
      byId.set(`audius:${user.id}`, {
        id: `audius:${user.id}`,
        provider: 'audius',
        providerId: user.id,
        name: user.name ?? user.handle ?? 'Unknown artist',
        artworkUrl: user.profile_picture?.['480x480'] ?? user.profile_picture?.['150x150'],
        externalUrl: user.handle ? `https://audius.co/${user.handle}` : undefined,
        genres: track.genre ? [track.genre] : [],
        popularity: track.play_count ?? 0,
      });
    }
    return [...byId.values()]
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .slice(0, limit);
  },
  async getTrendingSongs(limit = 24, genre?: string) {
    const params = new URLSearchParams({ app_name: 'ISAI', limit: String(limit), time: 'week' });
    const providerGenre = audiusGenre(genre);
    if (providerGenre) params.set('genre', providerGenre);
    const apiKey = process.env.EXPO_PUBLIC_AUDIUS_API_KEY?.trim();
    if (apiKey) params.set('api_key', apiKey);
    const result = await requestJson<AudiusEnvelope<AudiusTrack[]>>(`${API}/tracks/trending?${params}`);
    return (result.data ?? []).map((track) => toSong(track)).filter((track) => track.isPlayable && Boolean(track.playableAudioUrl));
  },
  async getRecentlyReleasedSongs(limit = 20, language) {
    const params = new URLSearchParams({ app_name: 'ISAI', limit: String(limit), offset: '0' });
    const result = await requestJson<AudiusEnvelope<AudiusTrack[]>>(`${API}/tracks/best_new_releases?${params}`);
    return (result.data ?? []).map((track) => toSong(track, { language }));
  },
  async getAlbum(id) {
    const result = await requestJson<AudiusEnvelope<AudiusPlaylist>>(`${API}/playlists/${encodeURIComponent(id)}?app_name=ISAI`);
    const album = result.data;
    if (!album) return null;
    const providerId = album.id;
    return { id: `audius:${providerId}`, provider: 'audius', providerId, title: album.playlist_name ?? 'Album', artistName: album.user?.name ?? 'Unknown artist', artistId: album.user?.id, artworkUrl: album.artwork?.['1000x1000'] ?? album.artwork?.['480x480'], externalUrl: album.permalink ? `https://audius.co${album.permalink}` : undefined, releaseDate: album.release_date, songs: (album.tracks ?? []).map((track) => toSong(track)) };
  },
  async getSong(id) {
    const result = await requestJson<AudiusEnvelope<AudiusTrack>>(`${API}/tracks/${encodeURIComponent(id)}?app_name=ISAI`);
    return result.data ? toSong(result.data) : null;
  },
  async getPlaylist(id) {
    const [playlistResult, tracksResult] = await Promise.all([
      requestJson<AudiusEnvelope<AudiusPlaylist>>(`${API}/playlists/${encodeURIComponent(id)}?app_name=ISAI`),
      requestJson<AudiusEnvelope<AudiusTrack[]>>(`${API}/playlists/${encodeURIComponent(id)}/tracks?app_name=ISAI&limit=100`),
    ]);
    const playlist = playlistResult.data;
    if (!playlist) return null;
    return {
      id: `audius:${playlist.id}`, provider: 'audius', providerId: playlist.id,
      title: playlist.playlist_name ?? 'Playlist', description: playlist.description,
      artworkUrl: playlist.artwork?.['1000x1000'] ?? playlist.artwork?.['480x480'],
      externalUrl: playlist.permalink ? `https://audius.co${playlist.permalink}` : undefined,
      ownerName: playlist.user?.name, popularity: playlist.total_play_count ?? playlist.favorite_count,
      songs: (tracksResult.data ?? playlist.tracks ?? []).map((track) => toSong(track)),
    };
  },
};
