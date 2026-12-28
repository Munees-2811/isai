import { SectionHeader, Skeleton } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Artwork, TrackRow } from '@/components/music';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth, usePlayer } from '@/hooks';
import {
  CatalogSong,
  getCatalogueSong,
  ProviderId,
  searchMusicCatalogue,
} from '@/services/music';
import {
  addTrackToMyPlaylist,
  createMyPlaylist,
  deleteMyPlaylist,
  LibraryAlbum,
  listMyFavouriteArtists,
  listMyFavouriteTracks,
  listMyPlaylists,
  listMyRecentlyAddedTracks,
  listMyRecentlyPlayedTracks,
  MyPlaylistRecord,
  playlistItemToTrack,
  removeMyPlaylistItem,
  reorderMyPlaylistItems,
  setMyFavouriteArtist,
  subscribeToMyLibrary,
  updateMyPlaylist,
} from '@/services/supabase';
import { Track } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type LibraryFilter = 'all' | 'playlists' | 'liked' | 'recent' | 'albums' | 'artists';
type LibrarySort = 'recent' | 'az';

const FILTERS: { id: LibraryFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'liked', label: 'Liked' },
  { id: 'recent', label: 'Recent' },
  { id: 'albums', label: 'Albums' },
  { id: 'artists', label: 'Artists' },
];

export default function LibraryScreen() {
  const { user, isLoading: authLoading, isSupabaseReady } = useAuth();
  const {
    currentTrack,
    isPlaying,
    likedTrackIds,
    playTrack,
    isLiked,
    toggleLike,
    addToQueue,
  } = usePlayer();
  const [playlists, setPlaylists] = useState<MyPlaylistRecord[]>([]);
  const [favourites, setFavourites] = useState<Track[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);
  const [recentlyAdded, setRecentlyAdded] = useState<Track[]>([]);
  const [favouriteArtists, setFavouriteArtists] = useState<
    Awaited<ReturnType<typeof listMyFavouriteArtists>>
  >([]);
  const [albums, setAlbums] = useState<LibraryAlbum[]>([]);
  const [filter, setFilter] = useState<LibraryFilter>('all');
  const [sort, setSort] = useState<LibrarySort>('recent');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showSongSearch, setShowSongSearch] = useState(false);
  const [songQuery, setSongQuery] = useState('');
  const [songResults, setSongResults] = useState<CatalogSong[]>([]);
  const [songSearchBusy, setSongSearchBusy] = useState(false);
  const [songSearchError, setSongSearchError] = useState<string | null>(null);
  const searchSequence = useRef(0);
  const songSearchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestActive = useRef(false);

  const refresh = useCallback(
    async (showSpinner = false) => {
      if (!user?.id || !isSupabaseReady) {
        setLoading(false);
        return;
      }
      if (requestActive.current) return;
      requestActive.current = true;
      if (showSpinner) setRefreshing(true);
      try {
        const [
          nextPlaylists,
          nextFavourites,
          nextPlayed,
          nextAdded,
          nextArtists,
        ] = await Promise.all([
          listMyPlaylists(),
          listMyFavouriteTracks(),
          listMyRecentlyPlayedTracks(16),
          listMyRecentlyAddedTracks(16),
          listMyFavouriteArtists(),
        ]);
        setPlaylists(nextPlaylists);
        setFavourites(nextFavourites);
        setRecentlyPlayed(nextPlayed);
        setRecentlyAdded(nextAdded);
        setFavouriteArtists(nextArtists);
        setAlbums(
          groupAlbums([
            ...nextFavourites,
            ...nextPlayed,
            ...nextPlaylists.flatMap((playlist) =>
              playlist.playlist_songs
                .map(playlistItemToTrack)
                .filter((track): track is Track => Boolean(track))
            ),
          ])
        );
        setError(null);
      } catch (refreshError) {
        setError(
          refreshError instanceof Error
            ? refreshError.message
            : 'Your library could not be loaded.'
        );
      } finally {
        requestActive.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isSupabaseReady, user?.id]
  );

  useEffect(() => {
    if (authLoading) return;
    void Promise.resolve().then(() => refresh());
    if (!user?.id || !isSupabaseReady) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToMyLibrary(user.id, () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 180);
    });
    return () => {
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, [authLoading, isSupabaseReady, refresh, user?.id]);

  useEffect(
    () => () => {
      if (songSearchTimer.current) clearTimeout(songSearchTimer.current);
    },
    []
  );

  const sortedPlaylists = useMemo(() => {
    if (sort === 'az') {
      return [...playlists].sort((a, b) => a.title.localeCompare(b.title));
    }
    return playlists;
  }, [playlists, sort]);

  const sortedFavourites = useMemo(() => {
    if (sort === 'az') {
      return [...favourites].sort((a, b) => a.title.localeCompare(b.title));
    }
    return favourites;
  }, [favourites, sort]);

  const sortedAlbums = useMemo(() => {
    if (sort === 'az') {
      return [...albums].sort((a, b) => a.title.localeCompare(b.title));
    }
    return albums;
  }, [albums, sort]);

  const activePlaylist = useMemo(
    () => playlists.find((playlist) => playlist.id === editingId) ?? null,
    [editingId, playlists]
  );

  const openCreate = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setFormError(null);
    setSongQuery('');
    setSongResults([]);
    setShowSongSearch(false);
    setConfirmDelete(false);
    setEditorOpen(true);
  };

  const openPlaylist = (playlist: MyPlaylistRecord) => {
    setEditingId(playlist.id);
    setTitle(playlist.title);
    setDescription(playlist.description ?? '');
    setFormError(null);
    setSongQuery('');
    setSongResults([]);
    setShowSongSearch(false);
    setConfirmDelete(false);
    setEditorOpen(true);
  };

  const closeEditor = () => {
    setEditorOpen(false);
    setConfirmDelete(false);
    setFormError(null);
  };

  const savePlaylist = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Give your playlist a name first.');
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      if (editingId) {
        await updateMyPlaylist(editingId, { title: cleanTitle, description });
      } else {
        await createMyPlaylist({ title: cleanTitle, description });
      }
      await refresh();
      if (!editingId) closeEditor();
    } catch (saveError) {
      setFormError(
        saveError instanceof Error
          ? saveError.message
          : 'Playlist changes could not be saved.'
      );
    } finally {
      setBusy(false);
    }
  };

  const removePlaylist = async () => {
    if (!editingId) return;
    setBusy(true);
    setFormError(null);
    try {
      await deleteMyPlaylist(editingId);
      await refresh();
      closeEditor();
    } catch (deleteError) {
      setFormError(
        deleteError instanceof Error
          ? deleteError.message
          : 'Playlist could not be deleted.'
      );
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  };

  const searchForSongs = async (query: string) => {
    const sequence = ++searchSequence.current;
    setSongQuery(query);
    if (!query.trim()) {
      if (songSearchTimer.current) clearTimeout(songSearchTimer.current);
      setSongSearchBusy(false);
      setSongResults([]);
      setSongSearchError(null);
      return;
    }
    if (songSearchTimer.current) clearTimeout(songSearchTimer.current);
    setSongSearchBusy(Boolean(query.trim()));
    setSongSearchError(null);
    songSearchTimer.current = setTimeout(() => {
      void searchMusicCatalogue(query, { category: 'songs', limit: 12, offset: 0 })
        .then((result) => {
          if (sequence === searchSequence.current) {
            setSongResults(result.songs);
            if (!result.songs.length && result.failures.length) {
              setSongSearchError('Music providers are temporarily unavailable.');
            }
          }
        })
        .catch((searchError: unknown) => {
          if (sequence === searchSequence.current) {
            setSongSearchError(
              searchError instanceof Error ? searchError.message : 'Search failed.'
            );
          }
        })
        .finally(() => {
          if (sequence === searchSequence.current) setSongSearchBusy(false);
        });
    }, 320);
  };

  const addSong = async (song: CatalogSong) => {
    if (!editingId || !activePlaylist) return;
    setBusy(true);
    setFormError(null);
    try {
      await addTrackToMyPlaylist(
        editingId,
        catalogSongToTrack(song),
        activePlaylist.playlist_songs.length
      );
      await refresh();
    } catch (addError) {
      setFormError(
        addError instanceof Error ? addError.message : 'Song could not be added.'
      );
    } finally {
      setBusy(false);
    }
  };

  const removePlaylistItem = async (itemId: string) => {
    if (!editingId) return;
    setBusy(true);
    setFormError(null);
    try {
      await removeMyPlaylistItem(editingId, itemId);
      await refresh();
    } catch (removeError) {
      setFormError(
        removeError instanceof Error
          ? removeError.message
          : 'Song could not be removed.'
      );
    } finally {
      setBusy(false);
    }
  };

  const movePlaylistItem = async (index: number, direction: -1 | 1) => {
    if (!activePlaylist) return;
    const targetIndex = index + direction;
    if (
      targetIndex < 0 ||
      targetIndex >= activePlaylist.playlist_songs.length
    ) {
      return;
    }
    const next = [...activePlaylist.playlist_songs];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    setBusy(true);
    setFormError(null);
    try {
      await reorderMyPlaylistItems(
        activePlaylist.id,
        next.map((item) => item.id)
      );
      await refresh();
    } catch (reorderError) {
      setFormError(
        reorderError instanceof Error
          ? reorderError.message
          : 'Playlist order could not be saved.'
      );
    } finally {
      setBusy(false);
    }
  };

  const playSavedTracks = async (
    tracks: Track[],
    selected?: Track,
    shuffle = false
  ) => {
    if (!tracks.length) return;
    setBusy(true);
    try {
      const resolvedTracks = await Promise.all(tracks.map(resolveTrack));
      const start = selected
        ? Math.max(0, resolvedTracks.findIndex((item) => item.id === selected.id))
        : 0;
      const orderedTracks = shuffle
        ? [
            resolvedTracks[start],
            ...shuffleTracks(resolvedTracks.filter((_, index) => index !== start)),
          ]
        : resolvedTracks;
      const selectedTrack = shuffle ? orderedTracks[0] : resolvedTracks[start];
      if (!selectedTrack) return;
      playTrack(selectedTrack, orderedTracks);
      router.push(`/player/${selectedTrack.id}`);
    } catch {
      setError(
        'This selection could not be prepared for playback. Try again in a moment.'
      );
    } finally {
      setBusy(false);
    }
  };

  const renderTrackSection = (
    heading: string,
    tracks: Track[],
    emptyCopy: string,
    sectionKey: string
  ) => (
    <View key={sectionKey} style={styles.section}>
      <SectionHeader
        title={heading}
        actionLabel={tracks.length ? 'Play all' : undefined}
        onActionPress={() => void playSavedTracks(tracks)}
      />
      {tracks.length ? (
        <View style={styles.trackList}>
          {tracks.map((track) => (
            <TrackRow
              key={`${sectionKey}:${track.id}`}
              track={track}
              isActive={currentTrack?.id === track.id}
              isPlaying={isPlaying}
              liked={isLiked(track.id) || likedTrackIds.includes(track.id)}
              onPress={() => void playSavedTracks(tracks, track)}
              onAddToQueue={() => addToQueue(track)}
              onToggleLike={() => toggleLike(track.id, track)}
            />
          ))}
        </View>
      ) : (
        <EmptyState icon="musical-notes-outline" text={emptyCopy} />
      )}
    </View>
  );

  if (authLoading || loading) {
    return (
      <ScreenContainer>
        <View style={styles.loadingWrap}>
          <Skeleton width={160} height={32} radius={Radius.sm} />
          <Skeleton height={84} radius={Radius.lg} />
          <Skeleton height={68} radius={Radius.lg} />
          <Skeleton height={68} radius={Radius.lg} />
          <Skeleton height={68} radius={Radius.lg} />
        </View>
      </ScreenContainer>
    );
  }

  const show = (section: LibraryFilter) =>
    filter === 'all' || filter === section;

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <Text style={styles.title}>Library</Text>
          <Pressable
            onPress={openCreate}
            style={({ pressed }) => [
              styles.createButton,
              pressed && { opacity: 0.85 },
            ]}
            accessibilityLabel="Create playlist">
            <Ionicons name="add" size={20} color={Colors.textInverse} />
            <Text style={styles.createButtonText}>New</Text>
          </Pressable>
        </View>

        {/* Filter & Sort Controls */}
        <View style={styles.controlsBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}>
            {FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setFilter(item.id)}
                  style={[styles.filterChip, active && styles.filterChipActive]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      active && styles.filterChipTextActive,
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            onPress={() => setSort((s) => (s === 'recent' ? 'az' : 'recent'))}
            style={styles.sortPill}
            accessibilityLabel="Toggle sort order">
            <Ionicons
              name="swap-vertical"
              size={14}
              color={Colors.textSecondary}
            />
            <Text style={styles.sortPillText}>
              {sort === 'recent' ? 'Recent' : 'A–Z'}
            </Text>
          </Pressable>
        </View>

        {!isSupabaseReady ? (
          <InlineState
            text="Connect Supabase to save a personal library."
            icon="cloud-offline-outline"
          />
        ) : null}
        {!user && isSupabaseReady ? (
          <InlineState
            text="Sign in to view your personal library."
            icon="person-circle-outline"
          />
        ) : null}
        {error ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={Colors.error}
            />
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={() => void refresh(true)}>
              <Text style={styles.retry}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {refreshing ? (
          <View style={styles.refreshRow}>
            <ActivityIndicator size="small" color={Colors.accent} />
            <Text style={styles.muted}>Syncing library</Text>
          </View>
        ) : null}

        {/* Liked Songs Collection Hero */}
        {show('liked') ? (
          <Pressable
            onPress={() => {
              if (favourites.length) void playSavedTracks(sortedFavourites);
            }}
            style={({ pressed }) => [
              styles.likedCard,
              pressed && { opacity: 0.9 },
            ]}>
            <View style={styles.likedIcon}>
              <Ionicons name="heart" size={24} color={Colors.accent} />
            </View>
            <View style={styles.likedBody}>
              <Text style={styles.likedTitle}>Liked Songs</Text>
              <Text style={styles.likedCount}>
                {favourites.length}{' '}
                {favourites.length === 1 ? 'song' : 'songs'} saved
              </Text>
            </View>
            <View style={styles.likedPlay}>
              <Ionicons
                name="play"
                size={18}
                color={Colors.textInverse}
                style={{ marginLeft: 2 }}
              />
            </View>
          </Pressable>
        ) : null}

        {/* User Playlists */}
        {show('playlists') ? (
          <View style={styles.section}>
            <SectionHeader
              title="Your Playlists"
              actionLabel="Create"
              onActionPress={openCreate}
            />
            {sortedPlaylists.length ? (
              <View style={styles.playlistList}>
                {sortedPlaylists.map((playlist) => {
                  const tracks = playlist.playlist_songs
                    .map(playlistItemToTrack)
                    .filter((track): track is Track => Boolean(track));
                  return (
                    <View key={playlist.id} style={styles.playlistCard}>
                      <Pressable
                        style={styles.playlistMain}
                        onPress={() => openPlaylist(playlist)}>
                        <Artwork
                          source={
                            playlist.artwork_url
                              ? { uri: playlist.artwork_url }
                              : tracks[0]?.artwork
                          }
                          style={styles.playlistArtwork}
                        />
                        <View style={styles.playlistInfo}>
                          <Text style={styles.playlistTitle} numberOfLines={1}>
                            {playlist.title}
                          </Text>
                          <Text
                            style={styles.playlistDescription}
                            numberOfLines={1}>
                            {playlist.description || 'Personal playlist'}
                          </Text>
                          <Text style={styles.playlistCount}>
                            {tracks.length}{' '}
                            {tracks.length === 1 ? 'song' : 'songs'}
                          </Text>
                        </View>
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={Colors.textMuted}
                        />
                      </Pressable>
                      <View style={styles.playlistActions}>
                        <Pressable
                          onPress={() => void playSavedTracks(tracks)}
                          disabled={!tracks.length}
                          style={[
                            styles.playlistAction,
                            !tracks.length && styles.disabledAction,
                          ]}>
                          <Ionicons
                            name="play"
                            size={15}
                            color={Colors.accent}
                          />
                          <Text style={styles.playlistActionText}>Play</Text>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            void playSavedTracks(tracks, undefined, true)
                          }
                          disabled={!tracks.length}
                          style={[
                            styles.playlistAction,
                            !tracks.length && styles.disabledAction,
                          ]}>
                          <Ionicons
                            name="shuffle"
                            size={15}
                            color={Colors.textSecondary}
                          />
                          <Text style={styles.playlistActionText}>Shuffle</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => openPlaylist(playlist)}
                          style={styles.playlistAction}>
                          <Ionicons
                            name="options-outline"
                            size={15}
                            color={Colors.textSecondary}
                          />
                          <Text style={styles.playlistActionText}>Manage</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : (
              <EmptyState
                icon="albums-outline"
                text="Create a playlist for the songs you want to keep together."
                actionLabel="Create playlist"
                onAction={openCreate}
              />
            )}
          </View>
        ) : null}

        {show('liked') &&
          renderTrackSection(
            'Favourite Songs',
            sortedFavourites,
            'Songs you like will appear here.',
            'favourites'
          )}

        {show('recent') &&
          renderTrackSection(
            'Recently Played',
            recentlyPlayed,
            'Your listening history will show up here after you play music.',
            'recent'
          )}

        {filter === 'all' &&
          recentlyAdded.length > 0 &&
          renderTrackSection(
            'Recently Added',
            recentlyAdded,
            'New catalogue releases will appear here when available.',
            'added'
          )}

        {show('artists') ? (
          <View style={styles.section}>
            <SectionHeader
              title="Favourite Artists"
              actionLabel="Discover"
              onActionPress={() => router.push('/(tabs)/search')}
            />
            {favouriteArtists.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.artistScroll}>
                {favouriteArtists.map((artist) => (
                  <View key={artist.id} style={styles.artistCard}>
                    <Artwork source={artist.image} style={styles.artistArtwork} />
                    <Text style={styles.artistName} numberOfLines={1}>
                      {artist.name}
                    </Text>
                    <Text style={styles.artistGenre} numberOfLines={1}>
                      {artist.genre}
                    </Text>
                    <Pressable
                      onPress={() => {
                        const searchArtist = {
                          ...artist,
                          provider: artist.provider ?? 'supabase',
                          providerId: artist.providerId ?? artist.id,
                        };
                        void setMyFavouriteArtist(searchArtist, false)
                          .then(() => refresh())
                          .catch((removeError: unknown) =>
                            setError(
                              removeError instanceof Error
                                ? removeError.message
                                : 'Artist could not be removed.'
                            )
                          );
                      }}
                      style={styles.artistHeart}
                      accessibilityLabel={`Remove ${artist.name} from favourite artists`}>
                      <Ionicons name="heart" size={16} color={Colors.accent} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <EmptyState
                icon="people-outline"
                text="Follow artists from Search to keep them close."
                actionLabel="Find artists"
                onAction={() => router.push('/(tabs)/search')}
              />
            )}
          </View>
        ) : null}

        {show('albums') ? (
          <View style={styles.section}>
            <SectionHeader title="Albums" />
            {sortedAlbums.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.albumScroll}>
                {sortedAlbums.map((album) => (
                  <Pressable
                    key={album.id}
                    style={styles.albumCard}
                    onPress={() => void playSavedTracks(album.tracks)}>
                    <Artwork
                      source={
                        album.artworkUrl
                          ? { uri: album.artworkUrl }
                          : album.tracks[0]?.artwork
                      }
                      style={styles.albumArtwork}
                    />
                    <Text style={styles.albumTitle} numberOfLines={1}>
                      {album.title}
                    </Text>
                    <Text style={styles.albumArtist} numberOfLines={1}>
                      {album.artistName}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <EmptyState
                icon="disc-outline"
                text="Albums from your saved songs and listening history will appear here."
              />
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Playlist Editor Modal */}
      <Modal
        visible={editorOpen}
        transparent
        animationType="slide"
        onRequestClose={closeEditor}>
        <View style={styles.modalBackdrop}>
          <View style={styles.editorSheet}>
            {confirmDelete ? (
              <View style={styles.confirmContent}>
                <View style={styles.confirmIcon}>
                  <Ionicons name="trash-outline" size={24} color={Colors.error} />
                </View>
                <Text style={styles.editorHeading}>Delete playlist?</Text>
                <Text style={styles.confirmCopy}>
                  “{title}” and its songs will be removed from your library. This
                  can’t be undone.
                </Text>
                {formError ? (
                  <Text style={styles.formError}>{formError}</Text>
                ) : null}
                <View style={styles.confirmActions}>
                  <Pressable
                    style={styles.cancelButton}
                    onPress={() => setConfirmDelete(false)}
                    disabled={busy}>
                    <Text style={styles.cancelText}>Keep</Text>
                  </Pressable>
                  <Pressable
                    style={styles.deleteButton}
                    onPress={() => void removePlaylist()}
                    disabled={busy}>
                    {busy ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.deleteText}>Delete</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <>
                <View style={styles.editorHeader}>
                  <View>
                    <Text style={styles.editorHeading}>
                      {editingId ? 'Edit playlist' : 'Create playlist'}
                    </Text>
                    <Text style={styles.editorSubheading}>
                      {editingId
                        ? 'Keep your collection in order.'
                        : 'Give your next collection a name.'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={closeEditor}
                    hitSlop={10}
                    accessibilityLabel="Close playlist editor">
                    <Ionicons name="close" size={24} color={Colors.textPrimary} />
                  </Pressable>
                </View>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.editorContent}>
                  <Text style={styles.inputLabel}>Playlist name</Text>
                  <TextInput
                    value={title}
                    onChangeText={setTitle}
                    maxLength={80}
                    placeholder="My playlist"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.input}
                  />
                  <Text style={styles.inputLabel}>Description</Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    maxLength={280}
                    multiline
                    placeholder="Add a description (optional)"
                    placeholderTextColor={Colors.textMuted}
                    style={[styles.input, styles.descriptionInput]}
                  />
                  <View style={styles.editorButtons}>
                    <Pressable
                      style={styles.saveButton}
                      onPress={() => void savePlaylist()}
                      disabled={busy}>
                      {busy ? (
                        <ActivityIndicator color={Colors.textInverse} />
                      ) : (
                        <Text style={styles.saveText}>
                          {editingId ? 'Save changes' : 'Create playlist'}
                        </Text>
                      )}
                    </Pressable>
                    {editingId ? (
                      <Pressable
                        style={styles.trashButton}
                        onPress={() => setConfirmDelete(true)}
                        disabled={busy}
                        accessibilityLabel="Delete playlist">
                        <Ionicons
                          name="trash-outline"
                          size={20}
                          color={Colors.error}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                  {formError ? (
                    <Text style={styles.formError}>{formError}</Text>
                  ) : null}

                  {activePlaylist ? (
                    <>
                      <View style={styles.detailHeadingRow}>
                        <Text style={styles.subsectionHeading}>
                          Songs ({activePlaylist.playlist_songs.length})
                        </Text>
                        <Pressable
                          onPress={() => {
                            searchSequence.current += 1;
                            if (songSearchTimer.current) {
                              clearTimeout(songSearchTimer.current);
                            }
                            setSongSearchBusy(false);
                            setShowSongSearch((current) => !current);
                            setSongQuery('');
                            setSongResults([]);
                            setSongSearchError(null);
                          }}>
                          <Text style={styles.addSongLabel}>
                            {showSongSearch ? 'Close search' : 'Add songs'}
                          </Text>
                        </Pressable>
                      </View>
                      {showSongSearch ? (
                        <View style={styles.songSearchBox}>
                          <View style={styles.searchInputRow}>
                            <Ionicons
                              name="search"
                              size={17}
                              color={Colors.textMuted}
                            />
                            <TextInput
                              value={songQuery}
                              onChangeText={(value) => void searchForSongs(value)}
                              placeholder="Search songs"
                              placeholderTextColor={Colors.textMuted}
                              style={styles.songSearchInput}
                            />
                          </View>
                          {songSearchBusy ? (
                            <ActivityIndicator size="small" color={Colors.accent} />
                          ) : null}
                          {songSearchError ? (
                            <Text style={styles.formError}>
                              {songSearchError}
                            </Text>
                          ) : null}
                          {songResults.map((song) => (
                            <Pressable
                              key={`${song.provider}:${song.providerId}`}
                              style={styles.searchResult}
                              onPress={() => void addSong(song)}
                              disabled={busy}>
                              <Artwork
                                source={
                                  song.artworkUrl && song.provider !== 'itunes'
                                    ? { uri: song.artworkUrl }
                                    : undefined
                                }
                                style={styles.searchArtwork}
                                iconSize={18}
                              />
                              <View style={styles.searchInfo}>
                                <Text
                                  style={styles.searchTitle}
                                  numberOfLines={1}>
                                  {song.title}
                                </Text>
                                <Text
                                  style={styles.searchArtist}
                                  numberOfLines={1}>
                                  {song.artistName} · {song.provider}
                                </Text>
                              </View>
                              <Ionicons
                                name="add-circle-outline"
                                size={22}
                                color={Colors.accent}
                              />
                            </Pressable>
                          ))}
                          {!songSearchBusy &&
                          songQuery.trim() &&
                          !songResults.length &&
                          !songSearchError ? (
                            <Text style={styles.emptySearch}>
                              No matching songs found.
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                      {activePlaylist.playlist_songs.length ? (
                        activePlaylist.playlist_songs.map((item, index) => {
                          const track = playlistItemToTrack(item);
                          if (!track) return null;
                          return (
                            <View key={item.id} style={styles.manageTrack}>
                              <Artwork
                                source={track.artwork}
                                style={styles.manageArtwork}
                                iconSize={18}
                              />
                              <View style={styles.manageInfo}>
                                <Text
                                  style={styles.manageTitle}
                                  numberOfLines={1}>
                                  {track.title}
                                </Text>
                                <Text
                                  style={styles.manageArtist}
                                  numberOfLines={1}>
                                  {track.artist}
                                </Text>
                              </View>
                              <View style={styles.reorderButtons}>
                                <Pressable
                                  onPress={() =>
                                    void movePlaylistItem(index, -1)
                                  }
                                  disabled={index === 0 || busy}
                                  hitSlop={6}>
                                  <Ionicons
                                    name="chevron-up"
                                    size={19}
                                    color={
                                      index === 0
                                        ? Colors.textMuted
                                        : Colors.textSecondary
                                    }
                                  />
                                </Pressable>
                                <Pressable
                                  onPress={() =>
                                    void movePlaylistItem(index, 1)
                                  }
                                  disabled={
                                    index ===
                                      activePlaylist.playlist_songs.length - 1 ||
                                    busy
                                  }
                                  hitSlop={6}>
                                  <Ionicons
                                    name="chevron-down"
                                    size={19}
                                    color={
                                      index ===
                                      activePlaylist.playlist_songs.length - 1
                                        ? Colors.textMuted
                                        : Colors.textSecondary
                                    }
                                  />
                                </Pressable>
                              </View>
                              <Pressable
                                onPress={() => void removePlaylistItem(item.id)}
                                disabled={busy}
                                hitSlop={8}
                                accessibilityLabel={`Remove ${track.title}`}>
                                <Ionicons
                                  name="remove-circle-outline"
                                  size={21}
                                  color={Colors.textMuted}
                                />
                              </Pressable>
                            </View>
                          );
                        })
                      ) : (
                        <Text style={styles.emptyDetail}>
                          This playlist is empty. Search above to add songs.
                        </Text>
                      )}
                    </>
                  ) : null}
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

async function resolveTrack(track: Track): Promise<Track> {
  if (
    track.audioUrl ||
    !track.provider ||
    !track.providerId ||
    track.provider === 'supabase'
  ) {
    return track;
  }
  try {
    const resolved = await getCatalogueSong(
      track.provider as ProviderId,
      track.providerId
    );
    return resolved ? catalogSongToTrack(resolved) : track;
  } catch {
    return track;
  }
}

function catalogSongToTrack(song: CatalogSong): Track {
  return {
    id: song.id,
    title: song.title,
    artist: song.artistName,
    album: song.albumTitle ?? 'Single',
    language: song.language ?? 'English',
    genre: song.genre ?? 'Music',
    durationSec: song.durationSeconds ?? 0,
    plays: song.popularity ?? 0,
    year: Number(song.releaseDate?.slice(0, 4)) || new Date().getFullYear(),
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

function shuffleTracks<T>(tracks: T[]) {
  const result = [...tracks];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function groupAlbums(tracks: Track[]): LibraryAlbum[] {
  const groups = new Map<string, LibraryAlbum>();
  for (const track of tracks) {
    if (!track.album || track.album === 'Single') continue;
    const id = `${track.artist.toLocaleLowerCase()}:${track.album.toLocaleLowerCase()}`;
    const group = groups.get(id);
    if (group) {
      if (!group.tracks.some((item) => item.id === track.id)) {
        group.tracks.push(track);
      }
      continue;
    }
    const artworkUrl =
      typeof track.artwork === 'object' && 'uri' in track.artwork
        ? track.artwork.uri
        : undefined;
    groups.set(id, {
      id,
      title: track.album,
      artistName: track.artist,
      artworkUrl,
      tracks: [track],
    });
  }
  return [...groups.values()];
}

function EmptyState({
  text,
  icon = 'musical-notes-outline',
  actionLabel,
  onAction,
}: {
  text: string;
  icon?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <Ionicons name={icon} size={28} color={Colors.textMuted} />
      <Text style={styles.emptyText}>{text}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={onAction}>
          <Text style={styles.emptyAction}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function InlineState({
  text,
  icon,
}: {
  text: string;
  icon: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.inlineState}>
      <Ionicons name={icon} size={17} color={Colors.textMuted} />
      <Text style={styles.inlineText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: {
    padding: Layout.screenPadding,
    gap: Spacing.md,
  },
  scrollContent: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Layout.miniPlayerHeight + Spacing.xxl + 28,
    gap: Spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  createButton: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
  },
  createButtonText: {
    color: Colors.textInverse,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  filterRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  filterChip: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  filterChipText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  filterChipTextActive: {
    color: Colors.textInverse,
  },
  sortPill: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  sortPillText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  likedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  likedIcon: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  likedBody: {
    flex: 1,
    gap: 2,
  },
  likedTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  likedCount: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  likedPlay: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: Spacing.xs,
  },
  playlistList: {
    gap: Spacing.sm + 4,
  },
  playlistCard: {
    overflow: 'hidden',
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  playlistMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  playlistArtwork: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceElevated,
  },
  playlistInfo: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  playlistTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  playlistDescription: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  playlistCount: {
    color: Colors.textMuted,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
  },
  playlistActions: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  playlistAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  disabledAction: {
    opacity: 0.4,
  },
  playlistActionText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  trackList: {
    gap: 4,
  },
  emptyState: {
    minHeight: 100,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyText: {
    maxWidth: 280,
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
  emptyAction: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
  artistScroll: {
    gap: Spacing.md,
    paddingRight: Spacing.md,
  },
  artistCard: {
    width: 116,
    alignItems: 'center',
    gap: 4,
  },
  artistArtwork: {
    width: 108,
    height: 108,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 2,
  },
  artistName: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
    textAlign: 'center',
  },
  artistGenre: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  artistHeart: {
    position: 'absolute',
    top: 2,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: Radius.full,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  albumScroll: {
    gap: Spacing.sm + 4,
    paddingRight: Spacing.md,
  },
  albumCard: {
    width: 140,
    gap: 4,
  },
  albumArtwork: {
    width: 140,
    height: 140,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 2,
  },
  albumTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14,
  },
  albumArtist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  muted: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  refreshRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    alignSelf: 'center',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  errorText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.regular,
    flex: 1,
    fontSize: Typography.size.xs,
  },
  retry: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xs,
  },
  inlineState: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  inlineText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: Colors.overlay,
  },
  editorSheet: {
    maxHeight: '90%',
    minHeight: 330,
    padding: Layout.screenPadding,
    paddingBottom: Spacing.xl,
    backgroundColor: Colors.secondaryBackground,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  editorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  editorHeading: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xl,
  },
  editorSubheading: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    marginTop: 2,
  },
  editorContent: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  inputLabel: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
    marginTop: Spacing.sm,
  },
  input: {
    height: Layout.buttonHeight,
    color: Colors.textPrimary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.md,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  descriptionInput: {
    height: 84,
    paddingTop: Spacing.sm + 4,
    textAlignVertical: 'top',
  },
  editorButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  saveButton: {
    flex: 1,
    height: Layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
  },
  saveText: {
    color: Colors.textInverse,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  trashButton: {
    width: Layout.buttonHeight,
    height: Layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.errorSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.3)',
  },
  formError: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
    marginTop: Spacing.xs,
  },
  detailHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  subsectionHeading: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  addSongLabel: {
    color: Colors.accent,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  songSearchBox: {
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInputRow: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  songSearchInput: {
    flex: 1,
    color: Colors.textPrimary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  searchResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingVertical: Spacing.xs,
  },
  searchArtwork: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  searchInfo: {
    flex: 1,
    gap: 2,
  },
  searchTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  searchArtist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  emptySearch: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    textAlign: 'center',
    padding: Spacing.sm,
  },
  manageTrack: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  manageArtwork: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  manageInfo: {
    flex: 1,
    gap: 2,
  },
  manageTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  manageArtist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  reorderButtons: {
    gap: 0,
  },
  emptyDetail: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    textAlign: 'center',
    paddingVertical: Spacing.lg,
  },
  confirmContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  confirmIcon: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.errorSoft,
  },
  confirmCopy: {
    maxWidth: 320,
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
    lineHeight: 20,
    textAlign: 'center',
  },
  confirmActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    marginTop: Spacing.sm,
  },
  cancelButton: {
    flex: 1,
    height: Layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  deleteButton: {
    flex: 1,
    height: Layout.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.error,
  },
  deleteText: {
    color: '#fff',
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
});
