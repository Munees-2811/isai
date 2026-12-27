import { requestJson } from './http';
import { CatalogAlbum, CatalogArtist, CatalogSong, CatalogSearchOptions, MusicProvider } from './types';

const proxy = process.env.EXPO_PUBLIC_MUSIC_PROVIDER_PROXY_URL?.replace(/\/$/, '');
type ProxySearchResponse = { artists?: CatalogArtist[]; songs?: CatalogSong[]; albums?: CatalogAlbum[] };

async function search(entity: 'artist' | 'recording' | 'release', query: string, options: CatalogSearchOptions = {}) {
  if (!proxy) throw new Error('MusicBrainz requires the configured catalogue backend proxy.');
  const params = new URLSearchParams({ provider: 'musicbrainz', entity, query, limit: String(options.limit ?? 20), offset: String(options.offset ?? 0) });
  if (options.language) params.set('language', options.language);
  if (options.genre) params.set('genre', options.genre);
  return requestJson<ProxySearchResponse>(`${proxy}/search?${params}`);
}

export const musicBrainzProvider: MusicProvider = {
  id: 'musicbrainz',
  async searchSongs(query, options = {}) {
    const result = await search('recording', query, options);
    return (result.songs ?? []).map((row) => ({ ...row, provider: 'musicbrainz', isPlayable: false, playableAudioUrl: undefined }));
  },
  async searchArtists(query, options = {}) {
    const result = await search('artist', query, options);
    return (result.artists ?? []).map((row) => ({ ...row, provider: 'musicbrainz' }));
  },
  async searchAlbums(query, options = {}) {
    const result = await search('release', query, options);
    return (result.albums ?? []).map((row) => ({ ...row, provider: 'musicbrainz', songs: [] }));
  },
  async getAlbum(id) {
    if (!proxy) throw new Error('MusicBrainz requires the configured catalogue backend proxy.');
    const params = new URLSearchParams({ provider: 'musicbrainz', id });
    const result = await requestJson<{ album?: CatalogAlbum }>(`${proxy}/album?${params}`);
    return result.album ? { ...result.album, provider: 'musicbrainz', songs: result.album.songs.map((row) => ({ ...row, playableAudioUrl: undefined, isPlayable: false })) } : null;
  },
};
