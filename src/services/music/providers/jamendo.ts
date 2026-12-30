import { requestJson } from './http';
import { CatalogAlbum, CatalogArtist, CatalogSong, CatalogSearchOptions, MusicProvider } from './types';

const API = 'https://api.jamendo.com/v3.0';
type JamendoTrack = {
  id: string; name?: string; artist_name?: string; artist_id?: string; album_name?: string;
  album_id?: string; image?: string; album_image?: string; duration?: number;
  audio?: string; audiodownload_allowed?: boolean; license_ccurl?: string; shareurl?: string; releasedate?: string; rating?: number;
  genre?: string; language?: string | null; lang?: string | null;
};
type JamendoArtist = { id: string; name?: string; image?: string; website?: string };
type JamendoEnvelope<T> = { results?: T[]; headers?: { status?: string; error_message?: string } };

function toSong(item: JamendoTrack, options: CatalogSearchOptions = {}): CatalogSong {
  const permittedByApi = item.audiodownload_allowed === true && Boolean(item.license_ccurl);
  return {
    id: `jamendo:${item.id}`, provider: 'jamendo', providerId: item.id,
    title: item.name ?? 'Untitled', artistName: item.artist_name ?? 'Unknown artist',
    artistId: item.artist_id, albumTitle: item.album_name, albumId: item.album_id,
    language: item.language ?? item.lang ?? null, genre: item.genre, releaseDate: item.releasedate, popularity: item.rating, durationSeconds: item.duration, artworkUrl: item.album_image ?? item.image,
    externalUrl: item.shareurl, playableAudioUrl: permittedByApi ? item.audio : undefined,
    playbackKind: permittedByApi ? 'full' : undefined, licenseUrl: item.license_ccurl,
    attribution: item.license_ccurl ? `Jamendo · ${item.license_ccurl}` : 'Jamendo',
    isPlayable: permittedByApi && Boolean(item.audio),
  };
}

async function call<T>(path: string, params: Record<string, string>) {
  const clientId = process.env.EXPO_PUBLIC_JAMENDO_CLIENT_ID?.trim();
  if (!clientId) throw new Error('Jamendo is not configured. Add a read-only Jamendo client ID or configure the provider proxy.');
  const urlParams = new URLSearchParams({ client_id: clientId, format: 'json', ...params });
  const response = await requestJson<JamendoEnvelope<T>>(`${API}/${path}?${urlParams}`);
  if (response.headers?.status === 'error') throw new Error(response.headers.error_message ?? 'Jamendo request failed.');
  return response.results ?? [];
}

export const jamendoProvider: MusicProvider = {
  id: 'jamendo',
  async searchSongs(query, options = {}) {
    return (await this.searchSongsPage?.(query, options))?.items ?? [];
  },
  async searchSongsPage(query, options = {}) {
    const params: Record<string, string> = { search: options.language ? `${query} ${options.language}` : query, limit: String(options.limit ?? 20), offset: String(options.offset ?? 0), include: 'musicinfo', audioformat: 'mp32' };
    if (options.genre) params.tags = options.genre;
    const results = await call<JamendoTrack>('tracks', params);
    return { items: results.map((item) => toSong(item, options)), hasMore: results.length >= (options.limit ?? 20) };
  },
  async searchArtists(query, options = {}) {
    const results = await call<JamendoArtist>('artists', { namesearch: query, limit: String(options.limit ?? 20), offset: String(options.offset ?? 0) });
    return results.map((item): CatalogArtist => ({ id: `jamendo:${item.id}`, provider: 'jamendo', providerId: item.id, name: item.name ?? 'Unknown artist', artworkUrl: item.image, externalUrl: item.website, genres: [] }));
  },
  async searchAlbums(query, options = {}) {
    const params: Record<string, string> = { namesearch: query, limit: String(options.limit ?? 20), offset: String(options.offset ?? 0) };
    if (options.genre) params.tags = options.genre;
    const results = await call<JamendoTrack>('albums', params);
    return results.map((item): CatalogAlbum => ({ id: `jamendo:${item.album_id ?? item.id}`, provider: 'jamendo', providerId: item.album_id ?? item.id, title: item.album_name ?? item.name ?? 'Album', artistName: item.artist_name ?? 'Unknown artist', artistId: item.artist_id, artworkUrl: item.album_image ?? item.image, externalUrl: item.shareurl, releaseDate: item.releasedate, popularity: item.rating, genre: item.genre, songs: [] }));
  },
  async getAlbum(id) {
    const results = await call<JamendoTrack>('albums/tracks', { id, limit: '50', audioformat: 'mp32' });
    const first = results[0];
    if (!first) return null;
    return { id: `jamendo:${first.album_id ?? id}`, provider: 'jamendo', providerId: first.album_id ?? id, title: first.album_name ?? 'Album', artistName: first.artist_name ?? 'Unknown artist', artistId: first.artist_id, artworkUrl: first.album_image, externalUrl: first.shareurl, songs: results.map((item) => toSong(item)) };
  },
  async getSong(id) {
    const results = await call<JamendoTrack>('tracks', { id, limit: '1', audioformat: 'mp32' });
    return results[0] ? toSong(results[0]) : null;
  },
};
