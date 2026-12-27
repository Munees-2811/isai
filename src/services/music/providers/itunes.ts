import { requestJson } from './http';
import { CatalogAlbum, CatalogSong, CatalogSearchOptions, MusicLanguage, MusicProvider } from './types';

const API = 'https://itunes.apple.com/search';
type ITunesItem = {
  trackId?: number; artistId?: number; collectionId?: number; artistName?: string;
  trackName?: string; collectionName?: string; artworkUrl100?: string;
  artworkUrl60?: string; previewUrl?: string; trackViewUrl?: string;
  artistViewUrl?: string; collectionViewUrl?: string; trackTimeMillis?: number;
  releaseDate?: string; primaryGenreName?: string;
};
type ITunesResponse = { results?: ITunesItem[] };

function imageUrl(item: ITunesItem) {
  return item.artworkUrl100?.replace(/100x100bb\./, '600x600bb.') ?? item.artworkUrl100 ?? item.artworkUrl60;
}

function song(item: ITunesItem, language?: MusicLanguage, allowPromoPreview = false): CatalogSong {
  const id = String(item.trackId ?? item.collectionId ?? 'unknown');
  const audio = allowPromoPreview ? item.previewUrl : undefined;
  return {
    id: `itunes:${id}`, provider: 'itunes', providerId: id,
    title: item.trackName ?? item.collectionName ?? 'Untitled',
    artistName: item.artistName ?? 'Unknown artist', artistId: item.artistId ? String(item.artistId) : undefined,
    albumTitle: item.collectionName, albumId: item.collectionId ? String(item.collectionId) : undefined,
    language, genre: item.primaryGenreName, releaseDate: item.releaseDate,
    durationSeconds: item.trackTimeMillis ? Math.round(item.trackTimeMillis / 1000) : undefined,
    artworkUrl: imageUrl(item), externalUrl: item.trackViewUrl ?? item.collectionViewUrl ?? item.artistViewUrl,
    playableAudioUrl: audio, playbackKind: audio ? 'preview' : undefined,
    attribution: audio ? 'Preview provided courtesy of iTunes' : undefined, isPlayable: Boolean(audio),
  };
}

export function createITunesProvider(options: { enablePromotionalPreviews?: boolean } = {}): MusicProvider {
  const allowPromoPreview = options.enablePromotionalPreviews === true;
  const search = async (term: string, entity: string, options: CatalogSearchOptions = {}) => {
    const combined = [term, options.genre].filter(Boolean).join(' ');
    const params = new URLSearchParams({ term: combined, country: 'IN', media: 'music', entity, limit: String(options.limit ?? 20), offset: String(options.offset ?? 0) });
    return requestJson<ITunesResponse>(`${API}?${params}`);
  };
  return {
    id: 'itunes',
    async searchSongs(query, options = {}) {
      const result = await search(options.language ? `${query} ${options.language}` : query, 'song', options);
      return (result.results ?? []).filter((item) => item.trackId).map((item) => song(item, options.language, allowPromoPreview));
    },
    async searchArtists(query, options = {}) {
      const result = await search(query, 'musicArtist', options);
      return (result.results ?? []).filter((item) => item.artistId).map((item) => ({
        id: `itunes:${item.artistId}`, provider: 'itunes' as const, providerId: String(item.artistId),
        name: item.artistName ?? 'Unknown artist', artworkUrl: imageUrl(item), externalUrl: item.artistViewUrl, genres: [],
      }));
    },
    async searchAlbums(query, options = {}) {
      const result = await search(query, 'album', options);
      return (result.results ?? []).filter((item) => item.collectionId).map((item): CatalogAlbum => ({
        id: `itunes:${item.collectionId}`, provider: 'itunes', providerId: String(item.collectionId),
        title: item.collectionName ?? 'Album', artistName: item.artistName ?? 'Unknown artist',
        artistId: item.artistId ? `itunes:${item.artistId}` : undefined, artworkUrl: imageUrl(item),
        externalUrl: item.collectionViewUrl, releaseDate: item.releaseDate, genre: item.primaryGenreName, songs: [],
      }));
    },
    async getAlbum(id): Promise<CatalogAlbum | null> {
      const params = new URLSearchParams({ id, entity: 'song', country: 'IN' });
      const result = await requestJson<ITunesResponse>(`https://itunes.apple.com/lookup?${params}`);
      const items = result.results ?? [];
      const collection = items.find((item) => item.collectionId);
      if (!collection) return null;
      return {
        id: `itunes:${collection.collectionId}`, provider: 'itunes', providerId: String(collection.collectionId),
        title: collection.collectionName ?? 'Album', artistName: collection.artistName ?? 'Unknown artist',
        artistId: collection.artistId ? `itunes:${collection.artistId}` : undefined,
        artworkUrl: imageUrl(collection), externalUrl: collection.collectionViewUrl,
        releaseDate: collection.releaseDate,
        songs: items.filter((item) => item.trackId).map((item) => song(item, undefined, allowPromoPreview)),
      };
    },
    async getSong(id): Promise<CatalogSong | null> {
      const params = new URLSearchParams({ id, country: 'IN' });
      const result = await requestJson<ITunesResponse>(`https://itunes.apple.com/lookup?${params}`);
      const item = (result.results ?? []).find((entry) => entry.trackId);
      return item ? song(item, undefined, allowPromoPreview) : null;
    },
  };
}

export const itunesProvider = createITunesProvider();
