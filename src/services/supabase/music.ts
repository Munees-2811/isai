import { supabase } from './client';
import { Artist, Track } from '@/types';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface PlaylistItemRecord {
  id: string;
  song_id: string | null;
  position: number;
  title?: string | null;
  artist_name?: string | null;
  album_title?: string | null;
  artwork_url?: string | null;
  language?: string | null;
  genre?: string | null;
  provider?: string | null;
  provider_song_id?: string | null;
  songs?: JoinedSong | null;
}

export interface MyPlaylistRecord {
  id: string;
  title: string;
  description: string;
  artwork_url: string | null;
  created_at: string;
  updated_at: string;
  playlist_songs: PlaylistItemRecord[];
}

export interface LibraryAlbum {
  id: string;
  title: string;
  artistName: string;
  artworkUrl?: string;
  tracks: Track[];
}

type JoinedSong = {
  id: string;
  provider: string;
  provider_song_id: string;
  title: string;
  language: string;
  genre: string | null;
  duration_seconds: number;
  audio_url: string | null;
  artwork_url: string | null;
  release_date: string | null;
  artist_id?: string | null;
  album_id?: string | null;
  artists?: { name?: string } | null;
  albums?: { title?: string; artwork_url?: string | null } | null;
};

type SavedTrackRow = {
  song_id: string | null;
  provider?: string | null;
  provider_song_id?: string | null;
  title?: string | null;
  artist_name?: string | null;
  album_title?: string | null;
  artwork_url?: string | null;
  language?: string | null;
  genre?: string | null;
  release_date?: string | null;
  songs?: JoinedSong | null;
};

function trackFromSavedRow(row: SavedTrackRow): Track | null {
  const song = row.songs;
  if (song) {
    return {
      id: song.id,
      title: song.title,
      artist: song.artists?.name ?? 'Unknown artist',
      album: song.albums?.title ?? 'Single',
      language: song.language,
      genre: song.genre ?? 'Music',
      durationSec: song.duration_seconds,
      plays: 0,
      year: Number(song.release_date?.slice(0, 4)) || new Date().getFullYear(),
      artwork: song.artwork_url || song.albums?.artwork_url ? { uri: song.artwork_url ?? song.albums?.artwork_url ?? '' } : undefined,
      accentColor: '#8B5CF6',
      audioUrl: song.audio_url ?? undefined,
      isPlayable: Boolean(song.audio_url),
      provider: song.provider,
      providerId: song.provider_song_id,
    };
  }
  if (!row.provider || !row.provider_song_id || !row.title) return null;
  return {
    id: `${row.provider}:${row.provider_song_id}`,
    title: row.title,
    artist: row.artist_name ?? 'Unknown artist',
    album: row.album_title ?? 'Single',
    language: row.language ?? 'English',
    genre: row.genre ?? 'Music',
    durationSec: 0,
    plays: 0,
    year: Number(row.release_date?.slice(0, 4)) || new Date().getFullYear(),
    artwork: row.artwork_url ? { uri: row.artwork_url } : undefined,
    accentColor: '#8B5CF6',
    provider: row.provider,
    providerId: row.provider_song_id,
    isPlayable: false,
  };
}

export function playlistItemToTrack(item: PlaylistItemRecord): Track | null {
  return trackFromSavedRow(item);
}

function snapshotTrack(track: Track) {
  if (!track.provider || !track.providerId || track.provider === 'supabase') return null;
  return {
    song_id: null,
    provider: track.provider,
    provider_song_id: track.providerId,
    title: track.title,
    artist_name: track.artist,
    album_title: track.album,
    artwork_url: typeof track.artwork === 'object' && 'uri' in track.artwork ? track.artwork.uri : null,
    language: track.language,
    genre: track.genre,
    release_date: track.year ? `${track.year}-01-01` : null,
  };
}

function requireClient() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export async function listSongs() {
  const client = requireClient();
  const { data, error } = await client
    .from('songs')
    .select('*, artists(name), albums(title, artwork_url)')
    .order('title');
  if (error) throw error;
  return data;
}

export async function searchCatalogueSongs(input: {
  query: string;
  language?: string;
  genre?: string;
  offset?: number;
  limit?: number;
  strictLanguage?: boolean;
}) {
  const client = requireClient();
  const query = input.query.trim().replace(/[%_,()]/g, ' ');
  if (!query) return { rows: [], hasMore: false };
  const pattern = `%${query}%`;
  const offset = Math.max(0, input.offset ?? 0);
  const limit = Math.max(1, Math.min(input.limit ?? 20, 100));
  const end = offset + limit;
  const fetchCount = Math.min(end + 1, 1000);
  if (offset >= 1000) return { rows: [], hasMore: false };

  const artistResult = await client.from('artists').select('id').ilike('name', pattern).limit(100);
  if (artistResult.error) throw artistResult.error;
  let titleQuery = client.from('songs').select('*, artists(name), albums(title, artwork_url)').ilike('title', pattern);
  if (input.language) {
    titleQuery = input.strictLanguage
      ? titleQuery.eq('language', input.language)
      : titleQuery.or(`language.eq.${input.language},language.is.null,language.ilike.unknown`);
  }
  if (input.genre) titleQuery = titleQuery.ilike('genre', `%${input.genre}%`);
  titleQuery = titleQuery.order('title').range(0, fetchCount - 1);

  const artistIds = (artistResult.data ?? []).map((artist) => artist.id);
  const queries = [titleQuery];
  if (artistIds.length) {
    let artistSongsQuery = client.from('songs').select('*, artists(name), albums(title, artwork_url)').in('artist_id', artistIds);
    if (input.language) {
      artistSongsQuery = input.strictLanguage
        ? artistSongsQuery.eq('language', input.language)
        : artistSongsQuery.or(`language.eq.${input.language},language.is.null,language.ilike.unknown`);
    }
    if (input.genre) artistSongsQuery = artistSongsQuery.ilike('genre', `%${input.genre}%`);
    queries.push(artistSongsQuery.order('title').range(0, fetchCount - 1));
  }
  const settled = await Promise.allSettled(queries);
  const rows: Record<string, unknown>[] = [];
  const failures: string[] = [];
  for (const result of settled) {
    if (result.status === 'rejected') {
      failures.push(String(result.reason));
      continue;
    }
    if (result.value.error) {
      failures.push(result.value.error.message);
      continue;
    }
    const found = (result.value.data ?? []) as Record<string, unknown>[];
    rows.push(...found);
  }
  if (!rows.length && failures.length) throw new Error(failures.join('; '));
  const unique = [...new Map(rows.map((row) => [String(row.id), row])).values()];
  unique.sort((a, b) => String(a.title ?? '').localeCompare(String(b.title ?? '')));
  return { rows: unique.slice(offset, end), hasMore: unique.length > end };
}

export async function listArtists() {
  const client = requireClient();
  const { data, error } = await client.from('artists').select('*').order('name');
  if (error) throw error;
  return data;
}

export async function listAlbums() {
  const client = requireClient();
  const { data, error } = await client.from('albums').select('*, artists(name)').order('title');
  if (error) throw error;
  return data;
}

export async function listCategories() {
  const client = requireClient();
  const { data, error } = await client.from('categories').select('*').order('name');
  if (error) throw error;
  return data;
}

export async function listMyPlaylists() {
  const client = requireClient();
  const { data, error } = await client
    .from('playlists')
    .select('*, playlist_songs(*, songs(*, artists(name), albums(title, artwork_url)))')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as MyPlaylistRecord[]).map((playlist) => ({
    ...playlist,
    playlist_songs: [...(playlist.playlist_songs ?? [])].sort((a, b) => a.position - b.position),
  }));
}

export async function createMyPlaylist(input: { title: string; description?: string; artworkUrl?: string }) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to create a playlist.');
  const { data, error } = await client.from('playlists').insert({
    user_id: user.id,
    title: input.title.trim(),
    description: input.description?.trim() ?? '',
    artwork_url: input.artworkUrl ?? null,
  }).select().single();
  if (error) throw error;
  return data;
}

export async function updateMyPlaylist(playlistId: string, input: { title: string; description?: string; artworkUrl?: string | null }) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to edit playlists.');
  const { data, error } = await client.from('playlists').update({
    title: input.title.trim(),
    description: input.description?.trim() ?? '',
    ...(input.artworkUrl === undefined ? {} : { artwork_url: input.artworkUrl }),
  }).eq('id', playlistId).eq('user_id', user.id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteMyPlaylist(playlistId: string) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to delete playlists.');
  const { error } = await client.from('playlists').delete().eq('id', playlistId).eq('user_id', user.id);
  if (error) throw error;
}

export async function addTrackToMyPlaylist(playlistId: string, track: Track, position: number) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to add songs to a playlist.');
  const { data: lastItem, error: positionError } = await client.from('playlist_songs')
    .select('position')
    .eq('playlist_id', playlistId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (positionError) throw positionError;
  const nextPosition = lastItem ? Number(lastItem.position) + 1 : Math.max(0, Math.floor(position));
  const shared = { playlist_id: playlistId, position: nextPosition };
  const snapshot = UUID_RE.test(track.id) ? null : snapshotTrack(track);
  if (!UUID_RE.test(track.id) && !snapshot) throw new Error('This result cannot be saved to a playlist.');
  const row = UUID_RE.test(track.id) ? { ...shared, song_id: track.id } : { ...shared, ...snapshot };
  const { error } = await client.from('playlist_songs').insert(row as never);
  if (error) throw error;
}

export async function addSongToMyPlaylist(playlistId: string, songId: string, position: number) {
  const client = requireClient();
  const { error } = await client.from('playlist_songs').insert({ playlist_id: playlistId, song_id: songId, position });
  if (error) throw error;
}

export async function removeSongFromMyPlaylist(playlistId: string, songId: string) {
  const client = requireClient();
  const { error } = await client.from('playlist_songs').delete().eq('playlist_id', playlistId).eq('song_id', songId);
  if (error) throw error;
}

export async function removeMyPlaylistItem(playlistId: string, itemId: string) {
  const client = requireClient();
  const { error } = await client.from('playlist_songs').delete().eq('playlist_id', playlistId).eq('id', itemId);
  if (error) throw error;
}

export async function reorderMyPlaylistItems(playlistId: string, itemIds: string[]) {
  const client = requireClient();
  const { error } = await client.rpc('isai_reorder_playlist_songs', { p_playlist_id: playlistId, p_item_ids: itemIds });
  if (error) throw error;
}

export async function listMyFavouriteSongIds() {
  const client = requireClient();
  const { data, error } = await client.from('favourites').select('song_id, provider, provider_song_id').order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((row) => row.song_id ?? (row.provider && row.provider_song_id ? `${row.provider}:${row.provider_song_id}` : '')).filter(Boolean);
}

export async function listMyFavouriteTracks() {
  const client = requireClient();
  const { data, error } = await client.from('favourites')
    .select('song_id, provider, provider_song_id, title, artist_name, album_title, artwork_url, language, genre, release_date, songs(*, artists(name), albums(title, artwork_url))')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as unknown as SavedTrackRow[]).map(trackFromSavedRow).filter((track): track is Track => Boolean(track));
}

export async function listMyListeningHistory(limit = 50) {
  const client = requireClient();
  const { data, error } = await client
    .from('listening_history')
    .select('*, songs(*, artists(name), albums(title, artwork_url))')
    .order('listened_at', { ascending: false })
    .limit(Math.max(1, Math.min(200, Math.floor(limit))));
  if (error) throw error;
  return data;
}

export async function updateMyProfile(input: { displayName?: string; avatarUrl?: string | null; preferredLanguage?: string }) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) throw new Error('Sign in to update your profile.');
  const updates: Record<string, string | null> = {};
  if (input.displayName !== undefined) updates.display_name = input.displayName.trim();
  if (input.avatarUrl !== undefined) updates.avatar_url = input.avatarUrl;
  if (input.preferredLanguage !== undefined) updates.preferred_language = input.preferredLanguage.trim();
  const { data, error } = await client.from('profiles').update(updates).eq('id', user.id).select().single();
  if (error) throw error;
  return data;
}

export async function setMyFavourite(songId: string, favourite: boolean, track?: Track) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  if (!UUID_RE.test(songId)) {
    const snapshot = track ? snapshotTrack(track) : null;
    if (!snapshot?.provider || !snapshot.provider_song_id) return;
    const externalQuery = client.from('favourites');
    const externalResult = favourite
      ? await externalQuery.upsert({ user_id: user.id, ...snapshot }, { onConflict: 'user_id,provider,provider_song_id' })
      : await externalQuery.delete().eq('user_id', user.id).eq('provider', snapshot.provider).eq('provider_song_id', snapshot.provider_song_id);
    if (externalResult.error) throw externalResult.error;
    return;
  }
  const query = client.from('favourites');
  const result = favourite
    ? await query.upsert({ user_id: user.id, song_id: songId }, { onConflict: 'user_id,song_id' })
    : await query.delete().eq('user_id', user.id).eq('song_id', songId);
  if (result.error) throw result.error;
}

export async function recordMyListening(songId: string, progressSeconds = 0, completed = false, track?: Track) {
  const externalSnapshot = track && !UUID_RE.test(songId) ? snapshotTrack(track) : null;
  if (!UUID_RE.test(songId) && !externalSnapshot) return;
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const { error } = await client.from('listening_history').insert({
    user_id: user.id,
    song_id: UUID_RE.test(songId) ? songId : null,
    progress_seconds: Math.max(0, Math.floor(progressSeconds)),
    completed,
    ...(externalSnapshot ?? {}),
  });
  if (error) throw error;
}

export async function listMyRecentlyPlayedTracks(limit = 20) {
  const client = requireClient();
  const { data, error } = await client.from('listening_history')
    .select('song_id, provider, provider_song_id, title, artist_name, album_title, artwork_url, language, genre, release_date, songs(*, artists(name), albums(title, artwork_url))')
    .order('listened_at', { ascending: false })
    .limit(Math.max(1, Math.min(100, Math.floor(limit))));
  if (error) throw error;
  const unique = new Map<string, Track>();
  for (const row of data as unknown as SavedTrackRow[]) {
    const track = trackFromSavedRow(row);
    if (track && !unique.has(track.id)) unique.set(track.id, track);
  }
  return [...unique.values()];
}

export async function listMyRecentlyAddedTracks(limit = 20) {
  const client = requireClient();
  const { data, error } = await client.from('songs')
    .select('*, artists(name), albums(title, artwork_url)')
    .order('created_at', { ascending: false })
    .limit(Math.max(1, Math.min(100, Math.floor(limit))));
  if (error) throw error;
  return (data as unknown as JoinedSong[]).map((song) => trackFromSavedRow({ song_id: song.id, songs: song })).filter((track): track is Track => Boolean(track));
}

export async function listMyLibraryAlbums(): Promise<LibraryAlbum[]> {
  const [favourites, history, playlists] = await Promise.all([
    listMyFavouriteTracks(),
    listMyRecentlyPlayedTracks(100),
    listMyPlaylists(),
  ]);
  const playlistTracks = playlists.flatMap((playlist) => playlist.playlist_songs.map(trackFromSavedRow).filter((track): track is Track => Boolean(track)));
  const groups = new Map<string, LibraryAlbum>();
  for (const track of [...favourites, ...history, ...playlistTracks]) {
    if (!track.album || track.album === 'Single') continue;
    const key = `${track.artist.toLocaleLowerCase()}:${track.album.toLocaleLowerCase()}`;
    const existing = groups.get(key);
    if (existing) {
      if (!existing.tracks.some((item) => item.id === track.id)) existing.tracks.push(track);
      continue;
    }
    const artworkUrl = typeof track.artwork === 'object' && 'uri' in track.artwork ? track.artwork.uri : undefined;
    groups.set(key, { id: key, title: track.album, artistName: track.artist, artworkUrl, tracks: [track] });
  }
  return [...groups.values()];
}

export async function setMyFavouriteArtist(artist: Artist, favourite: boolean) {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const isCatalogueArtist = UUID_RE.test(artist.id);
  const provider = artist.provider ?? (isCatalogueArtist ? null : artist.id.split(':')[0]);
  const providerArtistId = artist.providerId ?? (isCatalogueArtist ? null : artist.id.split(':').slice(1).join(':'));
  const query = client.from('favourite_artists');
  if (favourite) {
    const conflict = isCatalogueArtist ? 'user_id,artist_id' : 'user_id,provider,provider_artist_id';
    const imageUrl = typeof artist.image === 'object' && 'uri' in artist.image ? artist.image.uri : null;
    const { error } = await query.upsert({
      user_id: user.id,
      artist_id: isCatalogueArtist ? artist.id : null,
      provider: isCatalogueArtist ? null : provider,
      provider_artist_id: isCatalogueArtist ? null : providerArtistId,
      name: artist.name,
      image_url: imageUrl,
    }, { onConflict: conflict });
    if (error) throw error;
  } else {
    let request = query.delete().eq('user_id', user.id);
    request = isCatalogueArtist ? request.eq('artist_id', artist.id) : request.eq('provider', provider).eq('provider_artist_id', providerArtistId);
    const { error } = await request;
    if (error) throw error;
  }
}

export async function listMyFavouriteArtists(): Promise<Artist[]> {
  const client = requireClient();
  const { data, error } = await client.from('favourite_artists')
    .select('artist_id, provider, provider_artist_id, name, image_url, artists(name, genres)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map((row) => {
    const catalogueArtist = Array.isArray(row.artists) ? row.artists[0] : row.artists;
    return {
    id: row.artist_id ?? `${row.provider}:${row.provider_artist_id}`,
    name: catalogueArtist?.name ?? row.name,
    genre: catalogueArtist?.genres?.[0] ?? 'Artist',
    language: 'Music',
    monthlyListeners: 0,
    image: row.image_url ? { uri: row.image_url } : undefined,
    provider: row.provider ?? 'supabase',
    providerId: row.provider_artist_id ?? row.artist_id,
  }; });
}

export function subscribeToMyLibrary(userId: string, onChange: () => void) {
  const client = requireClient();
  const channel = client.channel(`isai-library-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'playlists', filter: `user_id=eq.${userId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'playlist_songs' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'favourites', filter: `user_id=eq.${userId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'favourite_artists', filter: `user_id=eq.${userId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'listening_history', filter: `user_id=eq.${userId}` }, onChange)
    .subscribe();
  return () => { void client.removeChannel(channel); };
}

export async function checkSupabaseConnectivity() {
  const client = requireClient();
  const { error } = await client.from('categories').select('id', { head: true, count: 'exact' });
  if (error) throw error;
  return true;
}

export async function saveMySearch(query: string) {
  const displayQuery = query.trim().replace(/\s+/g, ' ');
  const normalizedQuery = displayQuery.toLocaleLowerCase();
  if (!normalizedQuery) return;
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const { data: previous, error: lookupError } = await client
    .from('search_history')
    .select('search_count')
    .eq('user_id', user.id)
    .eq('normalized_query', normalizedQuery)
    .maybeSingle();
  if (lookupError) throw lookupError;
  const { error } = await client.from('search_history').upsert({
    user_id: user.id,
    normalized_query: normalizedQuery,
    display_query: displayQuery,
    last_searched_at: new Date().toISOString(),
    search_count: (previous?.search_count ?? 0) + 1,
  }, { onConflict: 'user_id,normalized_query' });
  if (error) throw error;
}

export async function listMySearchHistory(limit = 12) {
  const client = requireClient();
  const { data, error } = await client.from('search_history')
    .select('display_query, last_searched_at, search_count')
    .order('last_searched_at', { ascending: false })
    .limit(Math.max(1, Math.min(50, Math.floor(limit))));
  if (error) throw error;
  return data;
}

export async function clearMySearchHistory() {
  const client = requireClient();
  const { data: { user }, error: userError } = await client.auth.getUser();
  if (userError) throw userError;
  if (!user) return;
  const { error } = await client.from('search_history').delete().eq('user_id', user.id);
  if (error) throw error;
}

export async function listTrendingSearches(limit = 8) {
  const client = requireClient();
  const { data, error } = await client.from('trending_searches')
    .select('display_query, search_count')
    .order('search_count', { ascending: false })
    .limit(Math.max(1, Math.min(20, Math.floor(limit))));
  if (error) throw error;
  return data;
}

export async function searchMyPlaylists(query: string, offset = 0, limit = 20) {
  const client = requireClient();
  const start = Math.max(0, Math.floor(offset));
  const end = start + Math.max(1, Math.min(50, Math.floor(limit))) - 1;
  const request = client.from('playlists').select('*, playlist_songs(song_id, position, songs(*))');
  const filtered = query.trim() ? request.ilike('title', `%${query.trim().replace(/[%_]/g, '')}%`) : request;
  const { data, error } = await filtered.order('updated_at', { ascending: false }).range(start, end);
  if (error) throw error;
  return data;
}
