import { SectionHeader } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { TrackRow } from '@/components/music';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { usePlayer } from '@/hooks';
import {
  CatalogAlbum,
  CatalogArtist,
  CatalogCategory,
  CatalogPlaylist,
  CatalogSong,
  getCatalogueAlbum,
  getCataloguePlaylist,
  getPopularArtists,
  getRecentlyReleasedSongs,
  ISAI_LANGUAGES,
  MusicLanguage,
  searchMusicCatalogue,
} from '@/services/music';
import {
  clearMySearchHistory,
  listMyFavouriteArtists,
  listMySearchHistory,
  listTrendingSearches,
  saveMySearch,
  setMyFavouriteArtist,
} from '@/services/supabase';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const GENRES = ['Melody', 'Romantic', 'Folk', 'Classical', 'Pop', 'Rock', 'Devotional', 'Hip-hop', 'Instrumental'];
const CATEGORIES: { id: CatalogCategory; label: string }[] = [
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];
const PAGE_SIZE = 20;

type SearchSort = 'relevance' | 'popularity' | 'newest';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CatalogCategory>('songs');
  const [language, setLanguage] = useState<MusicLanguage | undefined>();
  const [genre, setGenre] = useState<string | undefined>();
  const [sort, setSort] = useState<SearchSort>('relevance');
  const [page, setPage] = useState(0);
  const [resultKey, setResultKey] = useState('');
  const [songs, setSongs] = useState<CatalogSong[]>([]);
  const [artists, setArtists] = useState<CatalogArtist[]>([]);
  const [albums, setAlbums] = useState<CatalogAlbum[]>([]);
  const [playlists, setPlaylists] = useState<CatalogPlaylist[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [trendingSearches, setTrendingSearches] = useState<string[]>([]);
  const [popularArtists, setPopularArtists] = useState<CatalogArtist[]>([]);
  const [newReleases, setNewReleases] = useState<CatalogSong[]>([]);
  const [favouriteArtistIds, setFavouriteArtistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState<CatalogAlbum | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] = useState<CatalogPlaylist | null>(null);
  const requestId = useRef(0);
  const lastSavedQuery = useRef('');
  const { currentTrack, isPlaying, playTrack, addToQueue, isLiked, toggleLike } = usePlayer();

  const searchKey = `${query.trim()}|${category}|${language ?? ''}|${genre ?? ''}`;
  const resultMatchesCurrentSearch = resultKey === searchKey;
  const activeListLength = resultMatchesCurrentSearch ? category === 'songs' ? songs.length : category === 'artists' ? artists.length : category === 'albums' ? albums.length : playlists.length : 0;

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      listMySearchHistory(12),
      listTrendingSearches(8),
      getPopularArtists(12),
      getRecentlyReleasedSongs(18),
      listMyFavouriteArtists(),
    ]).then(([history, trends, artistsResult, releases, favouriteArtistsResult]) => {
      if (!active) return;
      if (history.status === 'fulfilled') setRecentSearches(history.value.map((item) => item.display_query));
      if (trends.status === 'fulfilled') setTrendingSearches(trends.value.map((item) => item.display_query));
      if (artistsResult.status === 'fulfilled') setPopularArtists(artistsResult.value);
      if (releases.status === 'fulfilled') setNewReleases(releases.value);
      if (favouriteArtistsResult.status === 'fulfilled') setFavouriteArtistIds(favouriteArtistsResult.value.map((artist) => artist.id));
    }).finally(() => {
      if (active) setDiscoveryLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    const normalized = query.trim();
    if (normalized.length < 2) {
      return;
    }
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      void searchMusicCatalogue(normalized, {
        category,
        language,
        genre,
        offset: page * PAGE_SIZE,
        limit: PAGE_SIZE,
      }).then((result) => {
        if (currentRequest !== requestId.current) return;
        if (page === 0) {
          setSongs(result.songs);
          setArtists(result.artists);
          setAlbums(result.albums);
          setPlaylists(result.playlists);
        } else {
          setSongs((previous) => [...previous, ...result.songs]);
          setArtists((previous) => [...previous, ...result.artists]);
          setAlbums((previous) => [...previous, ...result.albums]);
          setPlaylists((previous) => [...previous, ...result.playlists]);
        }
        setResultKey(searchKey);
        setError(result.failures.length > 0 && result.songs.length + result.artists.length + result.albums.length + result.playlists.length === 0
          ? 'Music providers could not be reached. Check your connection and try again.'
          : '');
        const nextSuggestions = [
          ...result.songs.slice(0, 5).map((item) => item.title),
          ...result.artists.slice(0, 3).map((item) => item.name),
          ...result.albums.slice(0, 3).map((item) => item.title),
        ];
        setSuggestions([...new Set(nextSuggestions)].slice(0, 7));
        if (page === 0 && lastSavedQuery.current !== normalized.toLocaleLowerCase()) {
          lastSavedQuery.current = normalized.toLocaleLowerCase();
          setRecentSearches((previous) => [normalized, ...previous.filter((item) => item.toLocaleLowerCase() !== normalized.toLocaleLowerCase())].slice(0, 12));
          void saveMySearch(normalized).catch(() => {});
        }
      }).catch(() => {
        if (currentRequest === requestId.current) setError('Music providers could not be reached. Check your connection and try again.');
      }).finally(() => {
        if (currentRequest === requestId.current) setLoading(false);
      });
    }, 320);
    return () => clearTimeout(timer);
  }, [category, genre, language, page, query, searchKey]);

  const visibleSongs = useMemo(() => {
    if (!resultMatchesCurrentSearch) return [];
    if (sort === 'popularity') return [...songs].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    if (sort === 'newest') return [...songs].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
    return songs;
  }, [resultMatchesCurrentSearch, songs, sort]);
  const visibleAlbums = useMemo(() => !resultMatchesCurrentSearch ? [] : sort === 'newest' ? [...albums].sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '')) : albums, [albums, resultMatchesCurrentSearch, sort]);
  const visibleArtists = useMemo(() => !resultMatchesCurrentSearch ? [] : sort === 'popularity' ? [...artists].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)) : artists, [artists, resultMatchesCurrentSearch, sort]);
  const visiblePlaylists = useMemo(() => !resultMatchesCurrentSearch ? [] : sort === 'popularity' ? [...playlists].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)) : playlists, [playlists, resultMatchesCurrentSearch, sort]);

  const startSearch = (value: string) => {
    setQuery(value);
    setPage(0);
    setSelectedAlbum(null);
    setSelectedPlaylist(null);
  };

  const clearHistory = async () => {
    setRecentSearches([]);
    try { await clearMySearchHistory(); } catch { /* history remains cleared in this view */ }
  };

  const openAlbum = async (album: CatalogAlbum) => {
    setSelectedAlbum(album);
    setSelectedPlaylist(null);
    if (album.songs.length === 0) {
      try {
        const details = await getCatalogueAlbum(album.provider, album.providerId);
        if (details) setSelectedAlbum(details);
      } catch { setError('Album details are temporarily unavailable.'); }
    }
  };

  const openPlaylist = async (playlist: CatalogPlaylist) => {
    setSelectedPlaylist(playlist);
    setSelectedAlbum(null);
    if (playlist.songs.length === 0 && playlist.provider !== 'supabase') {
      try {
        const details = await getCataloguePlaylist(playlist.provider, playlist.providerId);
        if (details) setSelectedPlaylist(details);
      } catch { setError('Playlist tracks are temporarily unavailable.'); }
    }
  };

  const chooseArtist = (artist: CatalogArtist) => {
    setCategory('songs');
    startSearch(artist.name);
  };

  const toggleFavouriteArtist = async (artist: CatalogArtist) => {
    const wasFavourite = favouriteArtistIds.includes(artist.id);
    const previous = favouriteArtistIds;
    setFavouriteArtistIds(wasFavourite ? previous.filter((id) => id !== artist.id) : [...previous, artist.id]);
    try {
      await setMyFavouriteArtist({
        id: artist.id,
        name: artist.name,
        genre: artist.genres[0] ?? 'Artist',
        language: 'Music',
        monthlyListeners: artist.popularity ?? 0,
        image: artist.artworkUrl && artist.provider !== 'itunes' ? { uri: artist.artworkUrl } : undefined,
        provider: artist.provider,
        providerId: artist.providerId,
      }, !wasFavourite);
    } catch (favoriteError) {
      setFavouriteArtistIds(previous);
      setError(favoriteError instanceof Error ? favoriteError.message : 'Artist could not be saved.');
    }
  };

  const chooseSong = (song: CatalogSong) => {
    if (song.isPlayable && song.playableAudioUrl) {
      const track = toTrack(song);
      playTrack(track, [track]);
    }
  };

  const renderSong = (song: CatalogSong) => {
    const track = toTrack(song);
    const playable = Boolean(song.isPlayable && song.playableAudioUrl);
    return <TrackRow
      key={`${song.provider}:${song.providerId}`}
      track={track}
      disabled={!playable}
      isActive={currentTrack?.id === track.id}
      isPlaying={isPlaying}
      liked={isLiked(track.id)}
      onPress={() => chooseSong(song)}
      onAddToQueue={playable ? () => addToQueue(track) : undefined}
      onToggleLike={() => toggleLike(track.id, track)}
    />;
  };

  const showDiscovery = query.trim().length < 2;

  return (
    <ScreenContainer glowColor="rgba(29, 185, 84, 0.2)">
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Search</Text>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={startSearch}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 140)}
            onSubmitEditing={() => setFocused(false)}
            returnKeyType="search"
            placeholder="Songs, artists, albums, playlists"
            placeholderTextColor={Colors.textMuted}
            style={styles.input}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {loading ? <ActivityIndicator size="small" color={Colors.greenLight} /> : null}
          {query.length > 0 ? <Pressable onPress={() => startSearch('')} hitSlop={8}><Ionicons name="close-circle" size={19} color={Colors.textMuted} /></Pressable> : null}
        </View>

        {focused && query.trim().length >= 2 && suggestions.length > 0 ? (
          <View style={styles.suggestionBox}>
            {suggestions.map((suggestion) => <Pressable key={suggestion} onPress={() => { startSearch(suggestion); setFocused(false); }} style={styles.suggestionRow}><Ionicons name="return-down-back" size={16} color={Colors.textMuted} /><Text style={styles.suggestionText} numberOfLines={1}>{suggestion}</Text></Pressable>)}
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {CATEGORIES.map((item) => <Chip key={item.id} label={item.label} active={category === item.id} onPress={() => { setCategory(item.id); setPage(0); }} />)}
        </ScrollView>
        <View style={styles.filterLabel}><Ionicons name="options-outline" size={15} color={Colors.textMuted} /><Text style={styles.filterCaption}>LANGUAGE</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label="All" active={!language} onPress={() => { setLanguage(undefined); setPage(0); }} />
          {ISAI_LANGUAGES.map((item) => <Chip key={item} label={item} active={language === item} onPress={() => { setLanguage(item); setPage(0); }} />)}
        </ScrollView>
        <View style={styles.filterLabel}><Ionicons name="musical-notes-outline" size={15} color={Colors.textMuted} /><Text style={styles.filterCaption}>GENRE</Text></View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          <Chip label="All genres" active={!genre} onPress={() => { setGenre(undefined); setPage(0); }} />
          {GENRES.map((item) => <Chip key={item} label={item} active={genre === item} onPress={() => { setGenre(item); setPage(0); }} />)}
        </ScrollView>

        {showDiscovery ? (
          <>
            {recentSearches.length > 0 ? <View style={styles.section}><SectionHeader title="Recent searches" actionLabel="Clear" onActionPress={() => void clearHistory()} /><View style={styles.wrap}>{recentSearches.map((item) => <Chip key={item} label={item} icon="time-outline" active={false} onPress={() => startSearch(item)} />)}</View></View> : null}
            {trendingSearches.length > 0 ? <View style={styles.section}><SectionHeader title="Trending searches" /><View style={styles.wrap}>{trendingSearches.map((item) => <Chip key={item} label={item} icon="trending-up-outline" active={false} onPress={() => startSearch(item)} />)}</View></View> : null}
            {discoveryLoading ? <DiscoverySkeleton /> : null}
            {!discoveryLoading && popularArtists.length > 0 ? <View style={styles.section}><SectionHeader title="Popular artists" /><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.artistRow}>{popularArtists.map((artist) => <Pressable key={artist.id} style={styles.artistCard} onPress={() => chooseArtist(artist)}><Artwork uri={artist.artworkUrl} /><Text style={styles.artistName} numberOfLines={2}>{artist.name}</Text><Text style={styles.sourceLabel}>Audius</Text></Pressable>)}</ScrollView></View> : null}
            {!discoveryLoading && newReleases.length > 0 ? <View style={styles.section}><SectionHeader title="Recently released" /><View style={styles.trackList}>{newReleases.slice(0, 12).map(renderSong)}</View></View> : null}
            {!discoveryLoading && !popularArtists.length && !newReleases.length && !recentSearches.length && !trendingSearches.length ? <EmptyState title="Discover music" body="Search any song, artist, album, or playlist across available providers." /> : null}
          </>
        ) : (
          <View style={styles.section}>
            <View style={styles.sortRow}>
              <SectionHeader title={`${CATEGORIES.find((item) => item.id === category)?.label} · ${activeListLength}`} />
              <View style={styles.sortChoices}>
                <SortButton label="Popular" active={sort === 'popularity'} onPress={() => setSort('popularity')} />
                <SortButton label="Latest" active={sort === 'newest'} onPress={() => setSort('newest')} />
              </View>
            </View>
            {error ? <EmptyState title="Search unavailable" body={error} icon="cloud-offline-outline" /> : null}
            {loading && activeListLength === 0 ? <DiscoverySkeleton /> : null}
            {!error && !loading && resultMatchesCurrentSearch && activeListLength === 0 ? <EmptyState title="No matches yet" body="Try a different spelling or remove a filter." /> : null}
            {category === 'songs' && visibleSongs.map(renderSong)}
            {category === 'artists' && visibleArtists.map((artist) => <View key={artist.id} style={styles.resultCard}><Pressable style={styles.artistResultMain} onPress={() => chooseArtist(artist)}><Artwork uri={artist.provider === 'itunes' ? undefined : artist.artworkUrl} small /><View style={styles.resultInfo}><Text style={styles.resultTitle}>{artist.name}</Text><Text style={styles.resultSub}>{artist.genres.join(' · ') || artist.provider}</Text></View></Pressable><Pressable onPress={() => void toggleFavouriteArtist(artist)} hitSlop={9} accessibilityLabel={favouriteArtistIds.includes(artist.id) ? 'Remove favourite artist' : 'Add favourite artist'}><Ionicons name={favouriteArtistIds.includes(artist.id) ? 'heart' : 'heart-outline'} size={21} color={favouriteArtistIds.includes(artist.id) ? Colors.greenLight : Colors.textMuted} /></Pressable></View>)}
            {category === 'albums' && visibleAlbums.map((album) => <Pressable key={album.id} style={styles.resultCard} onPress={() => void openAlbum(album)}><Artwork uri={album.provider === 'itunes' ? undefined : album.artworkUrl} small /><View style={styles.resultInfo}><Text style={styles.resultTitle}>{album.title}</Text><Text style={styles.resultSub}>{album.artistName} · {album.releaseDate?.slice(0, 4) ?? album.provider}</Text></View><Ionicons name="chevron-forward" size={18} color={Colors.textMuted} /></Pressable>)}
            {category === 'playlists' && visiblePlaylists.map((playlist) => <Pressable key={playlist.id} style={styles.resultCard} onPress={() => void openPlaylist(playlist)}><Artwork uri={playlist.artworkUrl} small /><View style={styles.resultInfo}><Text style={styles.resultTitle}>{playlist.title}</Text><Text style={styles.resultSub}>{playlist.ownerName ?? playlist.provider} · {playlist.songs.length} songs</Text></View><Ionicons name="chevron-forward" size={18} color={Colors.textMuted} /></Pressable>)}
            {selectedAlbum ? <View style={styles.detailPanel}><SectionHeader title={selectedAlbum.title} actionLabel="Close" onActionPress={() => setSelectedAlbum(null)} /><Text style={styles.detailSub}>{selectedAlbum.artistName}</Text>{selectedAlbum.songs.map(renderSong)}</View> : null}
            {selectedPlaylist ? <View style={styles.detailPanel}><SectionHeader title={selectedPlaylist.title} actionLabel="Close" onActionPress={() => setSelectedPlaylist(null)} /><Text style={styles.detailSub}>{selectedPlaylist.description ?? selectedPlaylist.ownerName ?? ''}</Text>{selectedPlaylist.songs.map(renderSong)}</View> : null}
            {!loading && activeListLength >= PAGE_SIZE ? <Pressable style={styles.loadMore} onPress={() => setPage((value) => value + 1)}><Text style={styles.loadMoreText}>Load more</Text></Pressable> : null}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function toTrack(song: CatalogSong) {
  return {
    id: song.id, title: song.title, artist: song.artistName, album: song.albumTitle ?? 'Single',
    language: song.language ?? song.provider, genre: song.genre ?? song.provider,
    durationSec: song.durationSeconds ?? 0, plays: song.popularity ?? 0, year: Number(song.releaseDate?.slice(0, 4)) || new Date().getFullYear(),
    artwork: song.artworkUrl && song.provider !== 'itunes' ? { uri: song.artworkUrl } : undefined,
    accentColor: '#8B5CF6', audioUrl: song.playableAudioUrl, isPlayable: song.isPlayable,
    provider: song.provider, providerId: song.providerId,
  };
}

function Chip({ label, active, onPress, icon }: { label: string; active: boolean; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  return <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>{icon ? <Ionicons name={icon} size={14} color={active ? Colors.textPrimary : Colors.textSecondary} /> : null}<Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text></Pressable>;
}

function SortButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress}><Text style={[styles.sortText, active && styles.sortTextActive]}>{label}</Text></Pressable>;
}

function Artwork({ uri, small = false }: { uri?: string; small?: boolean }) {
  return uri ? <Image source={{ uri }} contentFit="cover" style={small ? styles.smallArtwork : styles.artistArtwork} transition={150} /> : <View style={[styles.artFallback, small ? styles.smallArtwork : styles.artistArtwork]}><Ionicons name="musical-notes" size={small ? 21 : 25} color={Colors.purpleLight} /></View>;
}

function DiscoverySkeleton() {
  return <View style={styles.skeletonBlock}><View style={styles.skeletonTitle} /><View style={styles.skeletonItems}>{[0, 1, 2].map((item) => <View key={item} style={styles.skeletonCard} />)}</View></View>;
}

function EmptyState({ title, body, icon = 'musical-notes-outline' }: { title: string; body: string; icon?: keyof typeof Ionicons.glyphMap }) {
  return <View style={styles.empty}><Ionicons name={icon} size={32} color={Colors.textMuted} /><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{body}</Text></View>;
}

const styles = StyleSheet.create({
  scrollContent: { paddingHorizontal: Layout.screenPadding, paddingTop: Spacing.md, paddingBottom: Layout.miniPlayerHeight + Spacing.xxxl + 22, gap: Spacing.lg },
  title: { color: Colors.textPrimary, fontSize: Typography.size.display, fontWeight: Typography.weight.extrabold, letterSpacing: -0.6 },
  searchBar: { minHeight: 54, borderRadius: Radius.lg, backgroundColor: Colors.surfaceElevated, borderWidth: 1, borderColor: Colors.borderStrong, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md + 2, gap: Spacing.sm + 2 },
  input: { flex: 1, color: Colors.textPrimary, fontSize: Typography.size.md, paddingVertical: 0 },
  suggestionBox: { marginTop: -Spacing.md, backgroundColor: Colors.surfaceElevated, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  suggestionRow: { minHeight: 42, paddingHorizontal: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border },
  suggestionText: { color: Colors.textPrimary, fontSize: Typography.size.sm, flex: 1 },
  chipRow: { gap: Spacing.sm, paddingRight: Spacing.md },
  chip: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, borderRadius: Radius.full, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, backgroundColor: Colors.surfaceElevated, borderWidth: 1, borderColor: Colors.border },
  chipActive: { backgroundColor: Colors.purpleSoft, borderColor: Colors.purple },
  chipText: { color: Colors.textSecondary, fontSize: Typography.size.xs + 1, fontWeight: Typography.weight.semibold },
  chipTextActive: { color: Colors.textPrimary },
  filterLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: -Spacing.md },
  filterCaption: { color: Colors.textMuted, fontSize: 10, fontWeight: Typography.weight.bold, letterSpacing: 1.2 },
  section: { gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  artistRow: { gap: Spacing.md, paddingRight: Spacing.md },
  artistCard: { width: 116, gap: Spacing.xs },
  artistArtwork: { width: 104, height: 104, borderRadius: Radius.full, backgroundColor: Colors.surfaceElevated },
  artistName: { color: Colors.textPrimary, fontSize: Typography.size.sm, fontWeight: Typography.weight.semibold },
  sourceLabel: { color: Colors.textMuted, fontSize: Typography.size.xs },
  artFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.surfaceElevated, borderRadius: Radius.md },
  smallArtwork: { width: 58, height: 58, borderRadius: Radius.md, backgroundColor: Colors.surfaceElevated },
  trackList: { gap: Spacing.xs },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sortChoices: { flexDirection: 'row', gap: Spacing.md },
  sortText: { color: Colors.textMuted, fontSize: Typography.size.xs + 1, fontWeight: Typography.weight.semibold },
  sortTextActive: { color: Colors.greenLight },
  resultCard: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.sm, borderRadius: Radius.md },
  artistResultMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  resultInfo: { flex: 1, gap: 3 },
  resultTitle: { color: Colors.textPrimary, fontSize: Typography.size.md, fontWeight: Typography.weight.semibold },
  resultSub: { color: Colors.textSecondary, fontSize: Typography.size.xs + 1 },
  detailPanel: { marginTop: Spacing.md, padding: Spacing.md, borderRadius: Radius.lg, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, gap: Spacing.sm },
  detailSub: { color: Colors.textSecondary, fontSize: Typography.size.sm },
  loadMore: { alignItems: 'center', padding: Spacing.md, borderRadius: Radius.full, backgroundColor: Colors.surfaceElevated },
  loadMoreText: { color: Colors.greenLight, fontSize: Typography.size.sm, fontWeight: Typography.weight.bold },
  skeletonBlock: { gap: Spacing.md, paddingVertical: Spacing.sm },
  skeletonTitle: { width: 150, height: 18, borderRadius: Radius.sm, backgroundColor: Colors.surfaceElevated },
  skeletonItems: { flexDirection: 'row', gap: Spacing.md },
  skeletonCard: { width: 104, height: 126, borderRadius: Radius.md, backgroundColor: Colors.surfaceElevated },
  empty: { alignItems: 'center', paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  emptyTitle: { color: Colors.textPrimary, fontSize: Typography.size.md, fontWeight: Typography.weight.bold },
  emptyText: { color: Colors.textSecondary, fontSize: Typography.size.sm, textAlign: 'center', lineHeight: 20 },
});
