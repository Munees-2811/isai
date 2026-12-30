import { SectionHeader, Skeleton } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Artwork, TrackRow } from '@/components/music';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth, usePlayer } from '@/hooks';
import {
  getAudiusRecommendationsForLanguage,
  getAudiusTrendingSongsForLanguage,
  getMusicDirectorsForLanguage,
  ISAI_GENRES,
  ISAI_LANGUAGES,
  searchMusicCatalogue,
} from '@/services/music';
import { CatalogSong } from '@/services/music/providers';
import {
  listMyPlaylists,
  listMyRecentlyPlayedTracks,
  MyPlaylistRecord,
  playlistItemToTrack,
} from '@/services/supabase';
import { Track } from '@/types';
import { getGreeting } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

const COLLECTIONS = [
  { id: 'Tamil', label: 'Tamil', subtitle: 'Fresh hits & indie' },
  { id: 'Telugu', label: 'Telugu', subtitle: 'Tollywood & beats' },
  { id: 'Malayalam', label: 'Malayalam', subtitle: 'Coastal melodies' },
  { id: 'Hindi', label: 'Hindi', subtitle: 'Romance & Bollywood' },
  { id: 'English', label: 'English', subtitle: 'Global picks' },
] as const;

export default function HomeScreen() {
  const { user, isSupabaseReady } = useAuth();
  const { currentTrack, isPlaying, playTrack, addToQueue, isLiked, toggleLike } =
    usePlayer();

  const defaultLanguage =
    ISAI_LANGUAGES.find(
      (item) => item.toLowerCase() === user?.preferredLanguage?.toLowerCase()
    ) ?? 'Tamil';

  const [overrideLanguage, setOverrideLanguage] = useState<string | null>(null);
  const selectedLanguage = (overrideLanguage ?? defaultLanguage) as (typeof ISAI_LANGUAGES)[number];
  const setSelectedLanguage = (lang: string) => setOverrideLanguage(lang);
  const [selectedGenre, setSelectedGenre] = useState<string | undefined>();
  const [selectedDirector, setSelectedDirector] = useState<string | undefined>();
  const [directorFeed, setDirectorFeed] = useState<{
    key: string;
    tracks: Track[];
    error: string | null;
  } | null>(null);
  const [recentlyPlayed, setRecentlyPlayed] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<MyPlaylistRecord[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [languageFeed, setLanguageFeed] = useState<{
    language: string;
    genre?: string;
    trending: Track[];
    recommended: Track[];
    recommendationOffset: number;
    hasMoreRecommendations: boolean;
    error: string | null;
  } | null>(null);
  const [moreStatus, setMoreStatus] = useState<{
    key: string;
    loading: boolean;
    error?: string;
  } | null>(null);
  const musicDirectors = getMusicDirectorsForLanguage();
  const directorFeedKey = `${selectedDirector ?? ''}:${selectedLanguage}:${selectedGenre ?? 'all'}`;

  useEffect(() => {
    if (!selectedDirector) return;
    let active = true;
    void searchMusicCatalogue(selectedDirector, {
      category: 'songs',
      language: selectedLanguage,
      genre: selectedGenre,
      limit: 50,
    }).then((result) => {
      if (!active) return;
      const directorTerm = ` ${normalizeMusicText(selectedDirector)} `;
      const playable = result.songs
        .filter((song) => {
          const metadata = ` ${normalizeMusicText([
            song.title,
            song.artistName,
            song.albumTitle,
            song.metadataText,
          ].filter(Boolean).join(' '))} `;
          return song.isPlayable && Boolean(song.playableAudioUrl) && metadata.includes(directorTerm);
        })
        .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
      setDirectorFeed({
        key: directorFeedKey,
        tracks: playable.map(toTrack),
        error: playable.length ? null : `No playable tracks whose provider metadata mentions ${selectedDirector} were found.`,
      });
    }).catch((error: unknown) => {
      if (!active) return;
      setDirectorFeed({
        key: directorFeedKey,
        tracks: [],
        error: error instanceof Error ? error.message : 'Could not load music director tracks.',
      });
    });
    return () => { active = false; };
  }, [directorFeedKey, selectedDirector, selectedGenre, selectedLanguage]);

  useEffect(() => {
    if (!user?.id || !isSupabaseReady) return;
    let active = true;
    void Promise.allSettled([
      listMyRecentlyPlayedTracks(10),
      listMyPlaylists(),
    ]).then(([recentRes, playlistRes]) => {
      if (!active) return;
      if (recentRes.status === 'fulfilled') setRecentlyPlayed(recentRes.value);
      if (playlistRes.status === 'fulfilled') setPlaylists(playlistRes.value);
    });
    return () => {
      active = false;
    };
  }, [isSupabaseReady, user?.id]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      getAudiusTrendingSongsForLanguage(selectedLanguage, 12, selectedGenre),
      getAudiusRecommendationsForLanguage(selectedLanguage, 24, selectedGenre, 0),
    ])
      .then(([trendingSongs, recommendedSongs]) => {
        if (!active) return;
        const trending = trendingSongs.map(toTrack);
        const trendingIds = new Set(trending.map((track) => track.id));
        setLanguageFeed({
          language: selectedLanguage,
          genre: selectedGenre,
          trending,
          recommended: recommendedSongs
            .map(toTrack)
            .filter((track) => !trendingIds.has(track.id)),
          recommendationOffset: 24,
          hasMoreRecommendations: recommendedSongs.length === 24,
          error: null,
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLanguageFeed({
          language: selectedLanguage,
          genre: selectedGenre,
          trending: [],
          recommended: [],
          recommendationOffset: 24,
          hasMoreRecommendations: false,
          error:
            error instanceof Error
              ? error.message
              : 'Music catalogue is unavailable right now.',
        });
      });
    return () => {
      active = false;
    };
  }, [selectedLanguage, selectedGenre]);

  const feedMatches =
    languageFeed?.language === selectedLanguage &&
    languageFeed.genre === selectedGenre;
  const trending = useMemo(
    () => (feedMatches ? languageFeed.trending : []),
    [feedMatches, languageFeed]
  );
  const recommended = useMemo(
    () => (feedMatches ? languageFeed.recommended : []),
    [feedMatches, languageFeed]
  );
  const tracksError = feedMatches ? languageFeed.error : null;
  const isLoadingTracks = !feedMatches;
  const directorFeedMatches = directorFeed?.key === directorFeedKey;
  const displayedTrending = selectedDirector && directorFeedMatches ? directorFeed.tracks : selectedDirector ? [] : trending;
  const displayedTrendingLoading = selectedDirector ? !directorFeedMatches : isLoadingTracks;
  const displayedTrendingError = selectedDirector && directorFeedMatches ? directorFeed.error : selectedDirector ? null : tracksError;
  const feedKey = `${selectedLanguage}:${selectedGenre ?? 'all'}`;
  const isLoadingMore = moreStatus?.key === feedKey && moreStatus.loading;
  const loadMoreError = moreStatus?.key === feedKey ? moreStatus.error : undefined;

  const featuredTrack = trending[0] ?? recommended[0] ?? recentlyPlayed[0] ?? null;

  const initials = (user?.displayName ?? 'I')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const loadMoreSongs = async () => {
    if (!feedMatches || !languageFeed?.hasMoreRecommendations || isLoadingMore) {
      return;
    }
    const offset = languageFeed.recommendationOffset;
    setMoreStatus({ key: feedKey, loading: true });
    try {
      const nextSongs = await getAudiusRecommendationsForLanguage(
        selectedLanguage,
        12,
        selectedGenre,
        offset
      );
      const existing = new Set(languageFeed.recommended.map((track) => track.id));
      const added = nextSongs
        .map(toTrack)
        .filter((track) => !existing.has(track.id));
      setLanguageFeed((current) => {
        if (
          !current ||
          current.language !== selectedLanguage ||
          current.genre !== selectedGenre
        ) {
          return current;
        }
        const currentIds = new Set(current.recommended.map((track) => track.id));
        return {
          ...current,
          recommended: [
            ...current.recommended,
            ...added.filter((track) => !currentIds.has(track.id)),
          ],
          recommendationOffset: offset + 12,
          hasMoreRecommendations: nextSongs.length === 12,
        };
      });
      setMoreStatus({ key: feedKey, loading: false });
    } catch (error) {
      setMoreStatus({
        key: feedKey,
        loading: false,
        error:
          error instanceof Error ? error.message : 'Could not load more songs.',
      });
    }
  };

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Header: Personalized Greeting + Notification + Avatar */}
        <Animated.View entering={FadeInDown.duration(360)} style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.userName} numberOfLines={1}>
              {user?.displayName ?? 'Listener'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setNotificationsOpen(true)}
              style={({ pressed }) => [
                styles.iconCircle,
                pressed && styles.iconCirclePressed,
              ]}
              accessibilityLabel="Notifications">
              <Ionicons
                name="notifications-outline"
                size={20}
                color={Colors.textPrimary}
              />
            </Pressable>
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.avatarBtn}
              accessibilityLabel="Open profile">
              {user?.avatarUrl ? (
                <Image
                  source={{ uri: user.avatarUrl }}
                  style={styles.avatarImg}
                  contentFit="cover"
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
            </Pressable>
          </View>
        </Animated.View>

        {/* Featured Music Banner */}
        {isLoadingTracks ? (
          <Skeleton height={164} radius={Radius.lg} />
        ) : featuredTrack ? (
          <Pressable
            onPress={() => {
              playTrack(featuredTrack, trending.length ? trending : [featuredTrack]);
              router.push(`/player/${featuredTrack.id}`);
            }}
            style={({ pressed }) => [
              styles.featuredCard,
              pressed && styles.cardPressed,
            ]}>
            <Artwork
              source={featuredTrack.artwork}
              style={styles.featuredArt}
              iconSize={32}
            />
            <View style={styles.featuredBody}>
              <Text style={styles.featuredEyebrow}>
                FEATURED · {selectedLanguage.toUpperCase()}
              </Text>
              <Text style={styles.featuredTitle} numberOfLines={2}>
                {featuredTrack.title}
              </Text>
              <Text style={styles.featuredArtist} numberOfLines={1}>
                {featuredTrack.artist}
              </Text>
              <View style={styles.featuredCta}>
                <Ionicons
                  name={
                    currentTrack?.id === featuredTrack.id && isPlaying
                      ? 'pause'
                      : 'play'
                  }
                  size={15}
                  color={Colors.textInverse}
                  style={
                    !(currentTrack?.id === featuredTrack.id && isPlaying)
                      ? { marginLeft: 2 }
                      : undefined
                  }
                />
                <Text style={styles.featuredCtaText}>
                  {currentTrack?.id === featuredTrack.id && isPlaying
                    ? 'Playing'
                    : 'Listen now'}
                </Text>
              </View>
            </View>
          </Pressable>
        ) : null}

        {/* Language Collections */}
        <View style={styles.section}>
          <SectionHeader title="Language Collections" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalList}>
            {COLLECTIONS.map((col) => {
              const active = selectedLanguage === col.id;
              return (
                <Pressable
                  key={col.id}
                  onPress={() => setSelectedLanguage(col.id)}
                  style={({ pressed }) => [
                    styles.collectionCard,
                    active && styles.collectionCardActive,
                    pressed && styles.cardPressed,
                  ]}>
                  <Text
                    style={[
                      styles.collectionTitle,
                      active && styles.collectionTitleActive,
                    ]}>
                    {col.label}
                  </Text>
                  <Text style={styles.collectionSub} numberOfLines={1}>
                    {col.subtitle}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Recently Played Horizontal Cards */}
        {recentlyPlayed.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title="Recently Played"
              actionLabel="Library"
              onActionPress={() => router.push('/(tabs)/library')}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}>
              {recentlyPlayed.map((track) => (
                <Pressable
                  key={`recent-${track.id}`}
                  onPress={() => playTrack(track, recentlyPlayed)}
                  style={({ pressed }) => [
                    styles.mediaCard,
                    pressed && styles.cardPressed,
                  ]}>
                  <Artwork
                    source={track.artwork}
                    style={styles.mediaArt}
                    iconSize={28}
                  />
                  <Text style={styles.mediaTitle} numberOfLines={1}>
                    {track.title}
                  </Text>
                  <Text style={styles.mediaSub} numberOfLines={1}>
                    {track.artist}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Recommended Playlists */}
        {playlists.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader
              title="Your Playlists"
              actionLabel="See all"
              onActionPress={() => router.push('/(tabs)/library')}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalList}>
              {playlists.slice(0, 6).map((playlist) => {
                const tracks = playlist.playlist_songs
                  .map(playlistItemToTrack)
                  .filter((t): t is Track => Boolean(t));
                return (
                  <Pressable
                    key={playlist.id}
                    onPress={() => {
                      if (tracks[0]) {
                        playTrack(tracks[0], tracks);
                        router.push(`/player/${tracks[0].id}`);
                      } else {
                        router.push('/(tabs)/library');
                      }
                    }}
                    style={({ pressed }) => [
                      styles.mediaCard,
                      pressed && styles.cardPressed,
                    ]}>
                    <Artwork
                      source={
                        playlist.artwork_url
                          ? { uri: playlist.artwork_url }
                          : tracks[0]?.artwork
                      }
                      style={styles.mediaArt}
                      iconSize={28}
                    />
                    <Text style={styles.mediaTitle} numberOfLines={1}>
                      {playlist.title}
                    </Text>
                    <Text style={styles.mediaSub} numberOfLines={1}>
                      {tracks.length} {tracks.length === 1 ? 'song' : 'songs'}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Genre Filter Pills */}
        <View style={styles.section}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: selectedGenre === undefined }}
              onPress={() => setSelectedGenre(undefined)}
              style={[
                styles.genreChip,
                selectedGenre === undefined && styles.genreChipSelected,
              ]}>
              <Text
                style={[
                  styles.genreChipText,
                  selectedGenre === undefined && styles.genreChipTextSelected,
                ]}>
                All genres
              </Text>
            </Pressable>
            {ISAI_GENRES.map((genre) => {
              const selected = selectedGenre === genre;
              return (
                <Pressable
                  key={genre}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedGenre(genre)}
                  style={[
                    styles.genreChip,
                    selected && styles.genreChipSelected,
                  ]}>
                  <Text
                    style={[
                      styles.genreChipText,
                      selected && styles.genreChipTextSelected,
                    ]}>
                    {genre}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Music director filter */}
        {musicDirectors.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="Music Directors" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: !selectedDirector }}
                onPress={() => setSelectedDirector(undefined)}
                style={[styles.genreChip, !selectedDirector && styles.genreChipSelected]}>
                <Text style={[styles.genreChipText, !selectedDirector && styles.genreChipTextSelected]}>
                  All
                </Text>
              </Pressable>
              {musicDirectors.map((director) => {
                const selected = selectedDirector === director.name;
                return (
                  <Pressable
                    key={director.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedDirector(selected ? undefined : director.name)}
                    style={[styles.genreChip, selected && styles.genreChipSelected]}>
                    <Text style={[styles.genreChipText, selected && styles.genreChipTextSelected]}>
                      {director.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Trending Songs */}
        <View style={styles.section}>
          <SectionHeader
            title={selectedDirector
              ? `Trending matches · ${selectedDirector}`
              : `Trending ${selectedLanguage}${selectedGenre ? ` ${selectedGenre}` : ''}`}
            actionLabel={displayedTrending.length ? 'Play all' : undefined}
            onActionPress={() => {
              if (displayedTrending[0]) {
                playTrack(displayedTrending[0], displayedTrending);
                router.push(`/player/${displayedTrending[0].id}`);
              }
            }}
          />
          {displayedTrendingLoading ? <TrackListSkeleton /> : null}
          {!displayedTrendingLoading && displayedTrendingError ? (
            <View style={styles.statusBox}>
              <Ionicons
                name="cloud-offline-outline"
                size={24}
                color={Colors.textMuted}
              />
              <Text style={styles.statusText}>{displayedTrendingError}</Text>
              {!selectedDirector ? <Text style={styles.statusHint}>Check your connection and try again.</Text> : null}
            </View>
          ) : null}
          {!displayedTrendingLoading && !displayedTrendingError && !displayedTrending.length ? (
            <View style={styles.statusBox}>
              <Text style={styles.statusText}>
                No playable {selectedLanguage} tracks found for this filter.
              </Text>
            </View>
          ) : null}
          <View style={styles.trackList}>
            {displayedTrending.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                liked={isLiked(track.id)}
                onPress={() => playTrack(track, displayedTrending)}
                onAddToQueue={() => addToQueue(track)}
                onToggleLike={() => toggleLike(track.id, track)}
              />
            ))}
          </View>
        </View>

        {/* Recommended Songs */}
        <View style={styles.section}>
          <SectionHeader
            title={`Recommended ${selectedGenre ? `${selectedGenre} ` : ''}Songs`}
            actionLabel="Search"
            onActionPress={() => router.push('/(tabs)/search')}
          />
          {isLoadingTracks ? <TrackListSkeleton /> : null}
          {!isLoadingTracks && !tracksError && !recommended.length ? (
            <View style={styles.statusBox}>
              <Text style={styles.statusText}>
                No more recommendations for {selectedLanguage} right now.
              </Text>
            </View>
          ) : null}
          <View style={styles.trackList}>
            {recommended.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                liked={isLiked(track.id)}
                onPress={() => playTrack(track, recommended)}
                onAddToQueue={() => addToQueue(track)}
                onToggleLike={() => toggleLike(track.id, track)}
              />
            ))}
          </View>
          {loadMoreError ? (
            <Text style={styles.errorHint}>{loadMoreError}</Text>
          ) : null}
          {feedMatches && languageFeed.hasMoreRecommendations ? (
            <Pressable
              accessibilityRole="button"
              disabled={isLoadingMore}
              onPress={() => void loadMoreSongs()}
              style={({ pressed }) => [
                styles.loadMoreButton,
                pressed && styles.cardPressed,
              ]}>
              {isLoadingMore ? (
                <ActivityIndicator size="small" color={Colors.accent} />
              ) : null}
              <Text style={styles.loadMoreText}>
                {isLoadingMore
                  ? 'Loading...'
                  : `Load more ${selectedLanguage} songs`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      {/* Notifications Sheet */}
      <Modal
        visible={notificationsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotificationsOpen(false)}>
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setNotificationsOpen(false)}>
          <View style={styles.noticeSheet}>
            <View style={styles.noticeHeader}>
              <Text style={styles.noticeTitle}>Notifications</Text>
              <Pressable onPress={() => setNotificationsOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </Pressable>
            </View>
            <View style={styles.noticeEmpty}>
              <Ionicons
                name="notifications-off-outline"
                size={28}
                color={Colors.textMuted}
              />
              <Text style={styles.noticeEmptyText}>
                You&apos;re all caught up. New release alerts will appear here.
              </Text>
            </View>
          </View>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
}

function TrackListSkeleton() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.skeletonRow}>
          <Skeleton width={52} height={52} radius={Radius.md} />
          <View style={styles.skeletonMeta}>
            <Skeleton width="65%" height={14} radius={Radius.sm} />
            <Skeleton width="40%" height={12} radius={Radius.sm} />
          </View>
        </View>
      ))}
    </View>
  );
}

function toTrack(song: CatalogSong): Track {
  return {
    id: song.id,
    title: song.title,
    artist: song.artistName,
    album: song.albumTitle ?? 'Single',
    language: song.language ?? 'Unknown',
    genre: song.genre ?? 'Independent',
    durationSec: song.durationSeconds ?? 0,
    plays: song.popularity ?? 0,
    year: song.releaseDate
      ? new Date(song.releaseDate).getFullYear()
      : new Date().getFullYear(),
    artwork: song.artworkUrl ? { uri: song.artworkUrl } : undefined,
    accentColor: Colors.accent,
    audioUrl: song.playableAudioUrl,
    isPlayable: song.isPlayable,
    provider: song.provider,
    providerId: song.providerId,
  };
}

function normalizeMusicText(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const styles = StyleSheet.create({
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
    gap: Spacing.md,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  greeting: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
    lineHeight: 18,
  },
  userName: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCirclePressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
  featuredCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  featuredArt: {
    width: 112,
    height: 112,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceElevated,
  },
  featuredBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  featuredEyebrow: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  featuredTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.lg,
    lineHeight: 22,
  },
  featuredArtist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  featuredCta: {
    marginTop: Spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
  },
  featuredCtaText: {
    color: Colors.textInverse,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xs,
  },
  cardPressed: {
    opacity: 0.86,
  },
  section: {
    gap: Spacing.xs,
  },
  horizontalList: {
    gap: Spacing.sm + 4,
    paddingRight: Spacing.md,
  },
  collectionCard: {
    width: 132,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  collectionCardActive: {
    backgroundColor: Colors.accentSoft,
    borderColor: Colors.accent,
  },
  collectionTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  collectionTitleActive: {
    color: Colors.accent,
  },
  collectionSub: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  mediaCard: {
    width: 140,
    gap: Spacing.xs + 2,
  },
  mediaArt: {
    width: 140,
    height: 140,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mediaTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14,
    marginTop: 2,
  },
  mediaSub: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  chipRow: {
    gap: Spacing.sm,
    paddingRight: Spacing.md,
  },
  genreChip: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genreChipSelected: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  genreChipText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  genreChipTextSelected: {
    color: Colors.textInverse,
  },
  trackList: {
    gap: 4,
  },
  skeletonList: {
    gap: Spacing.sm + 4,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingHorizontal: Spacing.sm,
  },
  skeletonMeta: {
    flex: 1,
    gap: Spacing.sm,
  },
  statusBox: {
    minHeight: 88,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    textAlign: 'center',
    fontSize: Typography.size.sm,
  },
  statusHint: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    textAlign: 'center',
    fontSize: Typography.size.xs,
  },
  errorHint: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    textAlign: 'center',
    fontSize: Typography.size.xs,
    marginTop: Spacing.xs,
  },
  loadMoreButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 44,
    paddingHorizontal: Spacing.xl,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  noticeSheet: {
    backgroundColor: Colors.card,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  noticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  noticeTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.lg,
  },
  noticeEmpty: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  noticeEmptyText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
    textAlign: 'center',
    lineHeight: 20,
  },
});
