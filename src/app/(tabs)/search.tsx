import { SectionHeader, Skeleton } from '@/components/common';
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
  ProviderSearchStatus,
  SearchMode,
  fetchFeaturedArtistPortraits,
  getCatalogueAlbum,
  getCataloguePlaylist,
  getFeaturedArtistsForLanguage,
  getRecentlyReleasedSongs,
  ISAI_LANGUAGES,
  mergeSearchSongs,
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
import { PixabayMediaItem, PixabayMediaKind, searchPixabayMedia } from '@/services/pixabay';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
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

const GENRES = [
  'Melody',
  'Romantic',
  'Folk',
  'Classical',
  'Pop',
  'Rock',
  'Devotional',
  'Hip-hop',
  'Instrumental',
];
const CATEGORIES: { id: CatalogCategory; label: string }[] = [
  { id: 'songs', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];
const PAGE_SIZE = 20;
const SEARCH_MODE_KEY = 'isai.search.mode.v1';
const SEARCH_MODES: { id: SearchMode; label: string; detail: string }[] = [
  { id: 'open', label: 'Open Source', detail: 'Audius + Jamendo' },
  { id: 'federated', label: 'Federated', detail: 'All registered stream adapters' },
  { id: 'local', label: 'Local', detail: 'Supabase catalogue' },
];

type SearchSort = 'relevance' | 'popularity' | 'newest';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CatalogCategory>('songs');
  const [language, setLanguage] = useState<MusicLanguage | undefined>();
  const [genre, setGenre] = useState<string | undefined>();
  const [mode, setMode] = useState<SearchMode>('open');
  const [strictLanguage, setStrictLanguage] = useState(false);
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
  const [artistPortraits, setArtistPortraits] = useState<Record<string, string>>({});
  const [newReleases, setNewReleases] = useState<CatalogSong[]>([]);
  const [favouriteArtistIds, setFavouriteArtistIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);
  const [selectedAlbum, setSelectedAlbum] = useState<CatalogAlbum | null>(null);
  const [selectedPlaylist, setSelectedPlaylist] =
    useState<CatalogPlaylist | null>(null);
  const [pixabayKind, setPixabayKind] = useState<PixabayMediaKind | null>(null);
  const [pixabaySearch, setPixabaySearch] = useState<{
    key: string;
    items: PixabayMediaItem[];
    error: string | null;
    loading: boolean;
  } | null>(null);
  const [pageMeta, setPageMeta] = useState<{
    key: string;
    nextCursors: Record<string, string>;
    sourceStatus: ProviderSearchStatus[];
  } | null>(null);
  const requestId = useRef(0);
  const requestedPageKey = useRef('');
  const lastSavedQuery = useRef('');
  const { currentTrack, isPlaying, playTrack, addToQueue, isLiked, toggleLike } =
    usePlayer();

  const searchKey = `${query.trim()}|${category}|${language ?? ''}|${genre ?? ''}|${mode}|${strictLanguage ? 'strict' : 'inclusive'}`;
  const currentPageMeta = pageMeta?.key === searchKey ? pageMeta : null;
  const pixabayKey = `${pixabayKind ?? ''}|${query.trim().toLocaleLowerCase()}`;
  const pixabayMatches = pixabaySearch?.key === pixabayKey;
  const resultMatchesCurrentSearch = resultKey === searchKey;
  const activeListLength = resultMatchesCurrentSearch
    ? category === 'songs'
      ? songs.length
      : category === 'artists'
        ? artists.length
        : category === 'albums'
          ? albums.length
          : playlists.length
    : 0;

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(SEARCH_MODE_KEY).then((saved) => {
      if (active && (saved === 'open' || saved === 'federated' || saved === 'local')) setMode(saved);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.allSettled([
      listMySearchHistory(12),
      listTrendingSearches(8),
      getRecentlyReleasedSongs(18),
      listMyFavouriteArtists(),
    ])
      .then(([history, trends, releases, favouriteArtistsResult]) => {
        if (!active) return;
        if (history.status === 'fulfilled')
          setRecentSearches(history.value.map((item) => item.display_query));
        if (trends.status === 'fulfilled')
          setTrendingSearches(trends.value.map((item) => item.display_query));
        if (releases.status === 'fulfilled') setNewReleases(releases.value);
        if (favouriteArtistsResult.status === 'fulfilled')
          setFavouriteArtistIds(
            favouriteArtistsResult.value.map((artist) => artist.id)
          );
      })
      .finally(() => {
        if (active) setDiscoveryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const requestKey = `${searchKey}|${page}`;
    if (requestedPageKey.current === requestKey) return;
    requestedPageKey.current = requestKey;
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
        mode,
        language,
        genre,
        strictLanguage,
        offset: page * PAGE_SIZE,
        limit: PAGE_SIZE,
        cursors: currentPageMeta?.nextCursors,
      })
        .then((result) => {
          if (currentRequest !== requestId.current) return;
          if (page === 0) {
            setSongs(result.songs);
            setArtists(result.artists);
            setAlbums(result.albums);
            setPlaylists(result.playlists);
          } else {
            setSongs((previous) => mergeSearchSongs(previous, result.songs));
            setArtists((previous) => [...previous, ...result.artists]);
            setAlbums((previous) => [...previous, ...result.albums]);
            setPlaylists((previous) => [...previous, ...result.playlists]);
          }
          setResultKey(searchKey);
          setPageMeta({ key: searchKey, nextCursors: result.nextCursors, sourceStatus: result.sourceStatus });
          setError(
            result.failures.length > 0 &&
              result.songs.length +
                result.artists.length +
                result.albums.length +
                result.playlists.length ===
                0
              ? 'Music providers could not be reached. Check your connection and try again.'
              : ''
          );
          const nextSuggestions = [
            ...result.songs.slice(0, 5).map((item) => item.title),
            ...result.artists.slice(0, 3).map((item) => item.name),
            ...result.albums.slice(0, 3).map((item) => item.title),
          ];
          setSuggestions([...new Set(nextSuggestions)].slice(0, 7));
          if (
            page === 0 &&
            lastSavedQuery.current !== normalized.toLocaleLowerCase()
          ) {
            lastSavedQuery.current = normalized.toLocaleLowerCase();
            setRecentSearches((previous) =>
              [
                normalized,
                ...previous.filter(
                  (item) =>
                    item.toLocaleLowerCase() !== normalized.toLocaleLowerCase()
                ),
              ].slice(0, 12)
            );
            void saveMySearch(normalized).catch(() => {});
          }
        })
        .catch(() => {
          if (currentRequest === requestId.current)
            setError(
              'Music providers could not be reached. Check your connection and try again.'
            );
        })
        .finally(() => {
          if (currentRequest === requestId.current) setLoading(false);
        });
    }, 320);
    return () => clearTimeout(timer);
  }, [category, currentPageMeta?.nextCursors, genre, language, mode, page, query, searchKey, strictLanguage]);

  useEffect(() => {
    if (!pixabayKind || query.trim().length < 2) return;
    let active = true;
    const key = pixabayKey;
    const timer = setTimeout(() => {
      setPixabaySearch({ key, items: [], error: null, loading: true });
      void searchPixabayMedia(query, pixabayKind)
        .then((items) => {
          if (active) setPixabaySearch({ key, items, error: null, loading: false });
        })
        .catch((error: unknown) => {
          if (active) setPixabaySearch({
            key,
            items: [],
            error: error instanceof Error ? error.message : 'Pixabay search failed.',
            loading: false,
          });
        });
    }, 320);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pixabayKey, pixabayKind, query]);

  const visibleSongs = useMemo(() => {
    if (!resultMatchesCurrentSearch) return [];
    if (sort === 'popularity')
      return [...songs].sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    if (sort === 'newest')
      return [...songs].sort((a, b) =>
        (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '')
      );
    return songs;
  }, [resultMatchesCurrentSearch, songs, sort]);
  const visibleAlbums = useMemo(
    () =>
      !resultMatchesCurrentSearch
        ? []
        : sort === 'newest'
          ? [...albums].sort((a, b) =>
              (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '')
            )
          : albums,
    [albums, resultMatchesCurrentSearch, sort]
  );
  const visibleArtists = useMemo(
    () =>
      !resultMatchesCurrentSearch
        ? []
        : sort === 'popularity'
          ? [...artists].sort(
              (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)
            )
          : artists,
    [artists, resultMatchesCurrentSearch, sort]
  );
  const visiblePlaylists = useMemo(
    () =>
      !resultMatchesCurrentSearch
        ? []
        : sort === 'popularity'
          ? [...playlists].sort(
              (a, b) => (b.popularity ?? 0) - (a.popularity ?? 0)
            )
          : playlists,
    [playlists, resultMatchesCurrentSearch, sort]
  );

  const startSearch = (value: string) => {
    setQuery(value);
    setPage(0);
    setSelectedAlbum(null);
    setSelectedPlaylist(null);
  };

  const selectMode = (nextMode: SearchMode) => {
    setMode(nextMode);
    setPage(0);
    void AsyncStorage.setItem(SEARCH_MODE_KEY, nextMode).catch(() => {});
  };

  const clearHistory = async () => {
    setRecentSearches([]);
    try {
      await clearMySearchHistory();
    } catch {
      /* cleared locally */
    }
  };

  const openAlbum = async (album: CatalogAlbum) => {
    setSelectedAlbum(album);
    setSelectedPlaylist(null);
    if (album.songs.length === 0) {
      try {
        const details = await getCatalogueAlbum(album.provider, album.providerId);
        if (details) setSelectedAlbum(details);
      } catch {
        setError('Album details are temporarily unavailable.');
      }
    }
  };

  const openPlaylist = async (playlist: CatalogPlaylist) => {
    setSelectedPlaylist(playlist);
    setSelectedAlbum(null);
    if (playlist.songs.length === 0 && playlist.provider !== 'supabase') {
      try {
        const details = await getCataloguePlaylist(
          playlist.provider,
          playlist.providerId
        );
        if (details) setSelectedPlaylist(details);
      } catch {
        setError('Playlist tracks are temporarily unavailable.');
      }
    }
  };

  const chooseArtist = (artist: CatalogArtist) => {
    setCategory('songs');
    startSearch(artist.name);
  };

  const toggleFavouriteArtist = async (artist: CatalogArtist) => {
    const wasFavourite = favouriteArtistIds.includes(artist.id);
    const previous = favouriteArtistIds;
    setFavouriteArtistIds(
      wasFavourite
        ? previous.filter((id) => id !== artist.id)
        : [...previous, artist.id]
    );
    try {
      await setMyFavouriteArtist(
        {
          id: artist.id,
          name: artist.name,
          genre: artist.genres[0] ?? 'Artist',
          language: 'Music',
          monthlyListeners: artist.popularity ?? 0,
          image:
            artist.artworkUrl && artist.provider !== 'itunes'
              ? { uri: artist.artworkUrl }
              : undefined,
          provider: artist.provider,
          providerId: artist.providerId,
        },
        !wasFavourite
      );
    } catch (favoriteError) {
      setFavouriteArtistIds(previous);
      setError(
        favoriteError instanceof Error
          ? favoriteError.message
          : 'Artist could not be saved.'
      );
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
    return (
      <TrackRow
        key={`${song.provider}:${song.providerId}`}
        track={track}
        disabled={!playable}
        isActive={currentTrack?.id === track.id}
        isPlaying={isPlaying}
        liked={isLiked(track.id)}
        onPress={() => chooseSong(song)}
        onAddToQueue={playable ? () => addToQueue(track) : undefined}
        onToggleLike={() => toggleLike(track.id, track)}
      />
    );
  };

  const displayPopularArtists = useMemo(
    () => getFeaturedArtistsForLanguage(language),
    [language]
  );

  useEffect(() => {
    let active = true;
    void fetchFeaturedArtistPortraits(displayPopularArtists).then((map) => {
      if (active) setArtistPortraits((prev) => ({ ...prev, ...map }));
    });
    return () => {
      active = false;
    };
  }, [displayPopularArtists]);

  const showDiscovery = query.trim().length < 2;

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Search</Text>

        {/* Rounded Search Field */}
        <View style={[styles.searchBar, focused && styles.searchBarFocused]}>
          <Ionicons
            name="search"
            size={20}
            color={focused ? Colors.accent : Colors.textSecondary}
          />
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
          {loading ? (
            <ActivityIndicator size="small" color={Colors.accent} />
          ) : null}
          {query.length > 0 ? (
            <Pressable onPress={() => startSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={19} color={Colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        {/* Suggestions */}
        {focused && query.trim().length >= 2 && suggestions.length > 0 ? (
          <View style={styles.suggestionBox}>
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion}
                onPress={() => {
                  startSearch(suggestion);
                  setFocused(false);
                }}
                style={styles.suggestionRow}>
                <Ionicons
                  name="search-outline"
                  size={16}
                  color={Colors.textMuted}
                />
                <Text style={styles.suggestionText} numberOfLines={1}>
                  {suggestion}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}

        {/* Category Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}>
          {CATEGORIES.map((item) => (
            <Chip
              key={item.id}
              label={item.label}
              active={category === item.id}
              onPress={() => {
                setCategory(item.id);
                setPage(0);
              }}
            />
          ))}
        </ScrollView>

        <View style={styles.section}>
          <SectionHeader title="Search Mode" />
          <View style={styles.wrap}>
            {SEARCH_MODES.map((item) => (
              <Chip
                key={item.id}
                label={item.label}
                active={mode === item.id}
                onPress={() => selectMode(item.id)}
              />
            ))}
          </View>
          <Text style={styles.modeDetail}>
            {SEARCH_MODES.find((item) => item.id === mode)?.detail}
          </Text>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Pixabay Visuals" />
          <View style={styles.wrap}>
            <Chip
              label="Images"
              active={pixabayKind === 'images'}
              onPress={() => setPixabayKind(pixabayKind === 'images' ? null : 'images')}
            />
            <Chip
              label="Videos"
              active={pixabayKind === 'videos'}
              onPress={() => setPixabayKind(pixabayKind === 'videos' ? null : 'videos')}
            />
          </View>
          {pixabayKind ? (
            query.trim().length < 2 ? (
              <Text style={styles.mediaHint}>Enter at least two characters to search Pixabay.</Text>
            ) : !pixabayMatches || pixabaySearch.loading ? (
              <ActivityIndicator size="small" color={Colors.accent} />
            ) : pixabaySearch.error ? (
              <EmptyState title="Pixabay unavailable" body={pixabaySearch.error} icon="cloud-offline-outline" />
            ) : pixabaySearch.items.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mediaRow}>
                {pixabaySearch.items.map((item) => (
                  <Pressable
                    key={`${item.kind}-${item.id}`}
                    style={styles.mediaCard}
                    onPress={() => void Linking.openURL(item.pageUrl).catch(() => {})}
                    accessibilityRole="link"
                    accessibilityLabel={`Open Pixabay ${item.kind.slice(0, -1)} by ${item.author}`}>
                    <Image source={{ uri: item.thumbnailUrl }} contentFit="cover" style={styles.mediaImage} />
                    <Text style={styles.mediaCredit} numberOfLines={1}>Pixabay · {item.author}</Text>
                    <Text style={styles.mediaTags} numberOfLines={1}>{item.tags}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <EmptyState title="No visual matches" body="Try another search phrase." icon="image-outline" />
            )
          ) : (
            <Text style={styles.mediaHint}>Search stock images and video thumbnails. Results open on Pixabay.</Text>
          )}
        </View>

        {/* Language Filters */}
        <View style={styles.filterGroup}>
          <Text style={styles.filterCaption}>LANGUAGE</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <Chip
              label="All"
              active={!language}
              onPress={() => {
                setLanguage(undefined);
                setPage(0);
              }}
            />
            <Chip
              label="Strict language"
              active={strictLanguage}
              onPress={() => {
                setStrictLanguage((value) => !value);
                setPage(0);
              }}
            />
            {ISAI_LANGUAGES.map((item) => (
              <Chip
                key={item}
                label={item}
                active={language === item}
                onPress={() => {
                  setLanguage(item);
                  setPage(0);
                }}
              />
            ))}
          </ScrollView>
        </View>

        {showDiscovery ? (
          <>
            {recentSearches.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader
                  title="Recently Searched"
                  actionLabel="Clear"
                  onActionPress={() => void clearHistory()}
                />
                <View style={styles.wrap}>
                  {recentSearches.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      icon="time-outline"
                      active={false}
                      onPress={() => startSearch(item)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {trendingSearches.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title="Trending Searches" />
                <View style={styles.wrap}>
                  {trendingSearches.map((item) => (
                    <Chip
                      key={item}
                      label={item}
                      icon="trending-up-outline"
                      active={false}
                      onPress={() => startSearch(item)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* Genre Discovery Grid */}
            <View style={styles.section}>
              <SectionHeader title="Browse Genres" />
              <View style={styles.genreGrid}>
                {GENRES.map((item) => {
                  const active = genre === item;
                  return (
                    <Pressable
                      key={item}
                      onPress={() => {
                        setGenre(active ? undefined : item);
                        startSearch(item);
                      }}
                      style={({ pressed }) => [
                        styles.genreCard,
                        active && styles.genreCardActive,
                        pressed && { opacity: 0.85 },
                      ]}>
                      <Text
                        style={[
                          styles.genreCardTitle,
                          active && styles.genreCardTitleActive,
                        ]}
                        numberOfLines={1}>
                        {item}
                      </Text>
                      <Ionicons
                        name="arrow-forward"
                        size={14}
                        color={active ? Colors.accent : Colors.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {discoveryLoading ? <DiscoverySkeleton /> : null}

            {!discoveryLoading && displayPopularArtists.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader
                  title={language ? `Popular ${language} Artists` : 'Popular Artists'}
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.artistRow}>
                  {displayPopularArtists.map((artist) => (
                    <Pressable
                      key={artist.id}
                      style={styles.artistCard}
                      onPress={() => chooseArtist(artist)}>
                      <ArtistAvatar
                        uri={artistPortraits[artist.name.toLowerCase()] ?? artist.artworkUrl}
                        name={artist.name}
                      />
                      <Text style={styles.artistName} numberOfLines={2}>
                        {artist.name}
                      </Text>
                      <Text style={styles.sourceLabel} numberOfLines={1}>
                        {artist.genres[0] ?? 'Artist'}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {!discoveryLoading && newReleases.length > 0 ? (
              <View style={styles.section}>
                <SectionHeader title="Recently Released" />
                <View style={styles.trackList}>
                  {newReleases.slice(0, 12).map(renderSong)}
                </View>
              </View>
            ) : null}

            {!discoveryLoading &&
            !displayPopularArtists.length &&
            !newReleases.length &&
            !recentSearches.length &&
            !trendingSearches.length ? (
              <EmptyState
                title="Discover music"
                body="Search any song, artist, album, or playlist across available providers."
              />
            ) : null}
          </>
        ) : (
          <View style={styles.section}>
            <View style={styles.sortRow}>
              <Text style={styles.resultsTitle}>
                {CATEGORIES.find((item) => item.id === category)?.label} ·{' '}
                {activeListLength}
              </Text>
              <View style={styles.sortChoices}>
                <SortButton
                  label="Popular"
                  active={sort === 'popularity'}
                  onPress={() => setSort('popularity')}
                />
                <SortButton
                  label="Latest"
                  active={sort === 'newest'}
                  onPress={() => setSort('newest')}
                />
              </View>
            </View>

            {currentPageMeta?.sourceStatus.length ? (
              <View style={styles.sourceStatus}>
                <Text style={styles.sourceStatusTitle}>Source check · received → unique</Text>
                {currentPageMeta.sourceStatus.map((source) => (
                  <Text key={source.source} style={source.error ? styles.sourceStatusError : styles.sourceStatusText}>
                    {source.source}: {source.error ?? `${source.received} → ${source.unique}${source.hasMore ? ' · more available' : source.received === 0 ? ' · no matches' : ''}`}
                  </Text>
                ))}
              </View>
            ) : null}

            {error ? (
              <EmptyState
                title="Search unavailable"
                body={error}
                icon="cloud-offline-outline"
              />
            ) : null}

            {loading && activeListLength === 0 ? <DiscoverySkeleton /> : null}

            {!error &&
            !loading &&
            resultMatchesCurrentSearch &&
            activeListLength === 0 ? (
              <EmptyState
                title="No matches yet"
                body="Try a different spelling or remove a filter."
              />
            ) : null}

            <View style={styles.trackList}>
              {category === 'songs' && visibleSongs.map(renderSong)}
              {category === 'artists' &&
                visibleArtists.map((artist) => (
                  <View key={artist.id} style={styles.resultCard}>
                    <Pressable
                      style={styles.artistResultMain}
                      onPress={() => chooseArtist(artist)}>
                      <ArtistAvatar
                        uri={
                          artist.provider === 'itunes'
                            ? undefined
                            : artist.artworkUrl
                        }
                        small
                      />
                      <View style={styles.resultInfo}>
                        <Text style={styles.resultTitle} numberOfLines={1}>
                          {artist.name}
                        </Text>
                        <Text style={styles.resultSub} numberOfLines={1}>
                          {artist.genres.join(' · ') || artist.provider}
                        </Text>
                      </View>
                    </Pressable>
                    <Pressable
                      onPress={() => void toggleFavouriteArtist(artist)}
                      hitSlop={9}
                      accessibilityLabel={
                        favouriteArtistIds.includes(artist.id)
                          ? 'Remove favourite artist'
                          : 'Add favourite artist'
                      }>
                      <Ionicons
                        name={
                          favouriteArtistIds.includes(artist.id)
                            ? 'heart'
                            : 'heart-outline'
                        }
                        size={21}
                        color={
                          favouriteArtistIds.includes(artist.id)
                            ? Colors.accent
                            : Colors.textMuted
                        }
                      />
                    </Pressable>
                  </View>
                ))}
              {category === 'albums' &&
                visibleAlbums.map((album) => (
                  <Pressable
                    key={album.id}
                    style={styles.resultCard}
                    onPress={() => void openAlbum(album)}>
                    <ArtistAvatar
                      uri={
                        album.provider === 'itunes' ? undefined : album.artworkUrl
                      }
                      small
                    />
                    <View style={styles.resultInfo}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {album.title}
                      </Text>
                      <Text style={styles.resultSub} numberOfLines={1}>
                        {album.artistName} ·{' '}
                        {album.releaseDate?.slice(0, 4) ?? album.provider}
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={Colors.textMuted}
                    />
                  </Pressable>
                ))}
              {category === 'playlists' &&
                visiblePlaylists.map((playlist) => (
                  <Pressable
                    key={playlist.id}
                    style={styles.resultCard}
                    onPress={() => void openPlaylist(playlist)}>
                    <ArtistAvatar uri={playlist.artworkUrl} small />
                    <View style={styles.resultInfo}>
                      <Text style={styles.resultTitle} numberOfLines={1}>
                        {playlist.title}
                      </Text>
                      <Text style={styles.resultSub} numberOfLines={1}>
                        {playlist.ownerName ?? playlist.provider} ·{' '}
                        {playlist.songs.length} songs
                      </Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={Colors.textMuted}
                    />
                  </Pressable>
                ))}
            </View>

            {selectedAlbum ? (
              <View style={styles.detailPanel}>
                <SectionHeader
                  title={selectedAlbum.title}
                  actionLabel="Close"
                  onActionPress={() => setSelectedAlbum(null)}
                />
                <Text style={styles.detailSub}>{selectedAlbum.artistName}</Text>
                {selectedAlbum.songs.map(renderSong)}
              </View>
            ) : null}

            {selectedPlaylist ? (
              <View style={styles.detailPanel}>
                <SectionHeader
                  title={selectedPlaylist.title}
                  actionLabel="Close"
                  onActionPress={() => setSelectedPlaylist(null)}
                />
                <Text style={styles.detailSub}>
                  {selectedPlaylist.description ??
                    selectedPlaylist.ownerName ??
                    ''}
                </Text>
                {selectedPlaylist.songs.map(renderSong)}
              </View>
            ) : null}

            {!loading && (category === 'songs'
              ? Boolean(currentPageMeta && Object.keys(currentPageMeta.nextCursors).length > 0)
              : activeListLength >= PAGE_SIZE) ? (
              <Pressable
                style={styles.loadMore}
                onPress={() => setPage((value) => value + 1)}>
                <Text style={styles.loadMoreText}>Load more results</Text>
              </Pressable>
            ) : null}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

function toTrack(song: CatalogSong) {
  return {
    id: song.id,
    title: song.title,
    artist: song.artistName,
    album: song.albumTitle ?? 'Single',
    language: song.language ?? song.provider,
    genre: song.genre ?? song.provider,
    durationSec: song.durationSeconds ?? 0,
    plays: song.popularity ?? 0,
    year:
      Number(song.releaseDate?.slice(0, 4)) || new Date().getFullYear(),
    artwork:
      song.artworkUrl && song.provider !== 'itunes'
        ? { uri: song.artworkUrl }
        : undefined,
    accentColor: Colors.accent,
    audioUrl: song.playableAudioUrl,
    isPlayable: song.isPlayable,
    provider: song.provider,
    providerId: song.providerId,
  };
}

function Chip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}>
      {icon ? (
        <Ionicons
          name={icon}
          size={14}
          color={active ? Colors.textInverse : Colors.textSecondary}
        />
      ) : null}
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function SortButton({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={[styles.sortText, active && styles.sortTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ArtistAvatar({
  uri,
  name,
  small = false,
}: {
  uri?: string;
  name?: string;
  small?: boolean;
}) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        contentFit="cover"
        style={small ? styles.smallArtwork : styles.artistArtwork}
        transition={180}
      />
    );
  }
  const initials = name
    ? name
        .replace(/\./g, ' ')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : '';
  return (
    <View
      style={[
        styles.artFallback,
        small ? styles.smallArtwork : styles.artistArtwork,
      ]}>
      {initials ? (
        <Text
          style={[
            styles.initialsText,
            small && { fontSize: Typography.size.sm },
          ]}>
          {initials}
        </Text>
      ) : (
        <Ionicons
          name="musical-notes-outline"
          size={small ? 20 : 26}
          color={Colors.textMuted}
        />
      )}
    </View>
  );
}

function DiscoverySkeleton() {
  return (
    <View style={styles.skeletonBlock}>
      <Skeleton width={160} height={18} radius={Radius.sm} />
      <View style={styles.skeletonItems}>
        {[0, 1, 2].map((item) => (
          <Skeleton
            key={item}
            width={104}
            height={124}
            radius={Radius.lg}
          />
        ))}
      </View>
    </View>
  );
}

function EmptyState({
  title,
  body,
  icon = 'musical-notes-outline',
}: {
  title: string;
  body: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={32} color={Colors.textMuted} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyText}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Layout.miniPlayerHeight + Spacing.xxl + 28,
    gap: Spacing.lg,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  searchBar: {
    height: Layout.buttonHeight,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm + 4,
  },
  searchBarFocused: {
    borderColor: Colors.accent,
    backgroundColor: Colors.surfaceElevated,
  },
  input: {
    flex: 1,
    color: Colors.textPrimary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.md,
    paddingVertical: 0,
  },
  suggestionBox: {
    marginTop: -Spacing.sm,
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  suggestionRow: {
    minHeight: 44,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  suggestionText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
    flex: 1,
  },
  filterGroup: {
    gap: Spacing.sm,
  },
  filterCaption: {
    color: Colors.textMuted,
    fontFamily: Typography.font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  chipRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  chipTextActive: {
    color: Colors.textInverse,
  },
  section: {
    gap: Spacing.xs,
  },
  modeDetail: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  sourceStatus: {
    gap: 3,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
  },
  sourceStatusTitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
    marginBottom: 2,
  },
  sourceStatusText: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  sourceStatusError: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
  },
  mediaRow: {
    gap: Spacing.sm + 4,
    paddingRight: Spacing.md,
  },
  mediaCard: {
    width: 168,
    gap: 5,
  },
  mediaImage: {
    width: 168,
    height: 112,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceElevated,
  },
  mediaCredit: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  mediaTags: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  mediaHint: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  genreGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  genreCard: {
    width: '48.6%',
    height: 54,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  genreCardActive: {
    backgroundColor: Colors.accentSoft,
    borderColor: Colors.accent,
  },
  genreCardTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14,
  },
  genreCardTitleActive: {
    color: Colors.accent,
  },
  artistRow: {
    gap: Spacing.md,
    paddingRight: Spacing.md,
  },
  artistCard: {
    width: 104,
    alignItems: 'center',
    gap: 4,
  },
  artistArtwork: {
    width: 96,
    height: 96,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  artistName: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
    textAlign: 'center',
    marginTop: 2,
  },
  sourceLabel: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  artFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  initialsText: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: 22,
    letterSpacing: 1,
  },
  smallArtwork: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
  },
  trackList: {
    gap: 4,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  resultsTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xl,
  },
  sortChoices: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  sortText: {
    color: Colors.textMuted,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  sortTextActive: {
    color: Colors.accent,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
  },
  artistResultMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    minWidth: 0,
  },
  resultInfo: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  resultTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14.5,
  },
  resultSub: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  detailPanel: {
    marginTop: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
  },
  detailSub: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  loadMore: {
    alignSelf: 'center',
    height: 44,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: Spacing.sm,
  },
  loadMoreText: {
    color: Colors.accent,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  skeletonBlock: {
    gap: Spacing.sm + 4,
    paddingVertical: Spacing.xs,
  },
  skeletonItems: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
});
