import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/services/supabase';

export type PixabayMediaKind = 'images' | 'videos';

export interface PixabayMediaItem {
  id: number;
  kind: PixabayMediaKind;
  tags: string;
  author: string;
  pageUrl: string;
  thumbnailUrl: string;
  likes: number;
}

interface PixabaySearchResponse {
  hits?: {
    id: number;
    tags?: string;
    user?: string;
    pageURL?: string;
    webformatURL?: string;
    videos?: {
      small?: { thumbnail?: string };
      medium?: { thumbnail?: string };
    };
    likes?: number;
  }[];
}

interface StoredSearch {
  savedAt: number;
  items: PixabayMediaItem[];
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function searchPixabayMedia(query: string, kind: PixabayMediaKind) {
  const normalizedQuery = query.trim().slice(0, 100);
  if (!normalizedQuery) return [];

  const cacheKey = `isai.pixabay.${kind}.${normalizedQuery.toLocaleLowerCase()}`;
  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as StoredSearch;
      if (Date.now() - parsed.savedAt < CACHE_TTL_MS) return parsed.items;
    }
  } catch {
    // A damaged cache entry should not prevent a fresh provider search.
  }

  if (!supabase) throw new Error('Connect Supabase to search Pixabay visuals.');
  const { data, error } = await supabase.functions.invoke<PixabaySearchResponse>(
    'pixabay-media',
    { body: { query: normalizedQuery, kind, page: 1, perPage: 18 } },
  );
  if (error) throw new Error('Pixabay search is unavailable right now.');

  const items = (data?.hits ?? []).flatMap((hit): PixabayMediaItem[] => {
    const thumbnailUrl = kind === 'images'
      ? hit.webformatURL
      : hit.videos?.small?.thumbnail ?? hit.videos?.medium?.thumbnail;
    if (!hit.pageURL || !thumbnailUrl?.startsWith('https://')) return [];
    return [{
      id: hit.id,
      kind,
      tags: hit.tags ?? '',
      author: hit.user ?? 'Pixabay contributor',
      pageUrl: hit.pageURL,
      thumbnailUrl,
      likes: hit.likes ?? 0,
    }];
  });

  const entry: StoredSearch = { savedAt: Date.now(), items };
  await AsyncStorage.setItem(cacheKey, JSON.stringify(entry)).catch(() => {});
  return items;
}
