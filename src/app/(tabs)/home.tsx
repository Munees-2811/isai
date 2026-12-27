import { BrandLogo, SectionHeader } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { TrackRow } from '@/components/music';
import { Colors, Layout, Spacing, Typography } from '@/constants';
import { useAuth, usePlayer } from '@/hooks';
import { getAudiusRecommendationsForLanguage, getAudiusTrendingSongsForLanguage, ISAI_GENRES, ISAI_LANGUAGES } from '@/services/music';
import { CatalogSong } from '@/services/music/providers';
import { Track } from '@/types';
import { getGreeting } from '@/utils/format';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function HomeScreen() {
  const { user } = useAuth();
  const { currentTrack, isPlaying, playTrack, addToQueue, isLiked, toggleLike } =
    usePlayer();

  const [languageFeed, setLanguageFeed] = useState<{
    language: string;
    genre?: string;
    trending: Track[];
    recommended: Track[];
    recommendationOffset: number;
    hasMoreRecommendations: boolean;
    error: string | null;
  } | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string | undefined>();
  const [moreStatus, setMoreStatus] = useState<{ key: string; loading: boolean; error?: string } | null>(null);
  const preferredLanguage = ISAI_LANGUAGES.find(
    (item) => item.toLowerCase() === user?.preferredLanguage?.toLowerCase()
  ) ?? 'Tamil';

  useEffect(() => {
    let active = true;
    void Promise.all([
      getAudiusTrendingSongsForLanguage(preferredLanguage, 12, selectedGenre),
      getAudiusRecommendationsForLanguage(preferredLanguage, 12, selectedGenre),
    ]).then(([trendingSongs, recommendedSongs]) => {
      if (!active) return;
      const trending = trendingSongs.map(toTrack);
      const trendingIds = new Set(trending.map((track) => track.id));
      setLanguageFeed({
        language: preferredLanguage,
        genre: selectedGenre,
        trending,
        recommended: recommendedSongs.map(toTrack).filter((track) => !trendingIds.has(track.id)),
        recommendationOffset: 36,
        hasMoreRecommendations: recommendedSongs.length === 12,
        error: null,
      });
    }).catch((error: unknown) => {
      if (!active) return;
      setLanguageFeed({
        language: preferredLanguage,
        genre: selectedGenre,
        trending: [],
        recommended: [],
        recommendationOffset: 24,
        hasMoreRecommendations: false,
        error: error instanceof Error ? error.message : 'Music catalogue is unavailable right now.',
      });
    });
    return () => { active = false; };
  }, [preferredLanguage, selectedGenre]);

  const feedMatchesLanguage = languageFeed?.language === preferredLanguage && languageFeed.genre === selectedGenre;
  const trending = useMemo(
    () => feedMatchesLanguage ? languageFeed.trending : [],
    [feedMatchesLanguage, languageFeed]
  );
  const recommended = useMemo(
    () => feedMatchesLanguage ? languageFeed.recommended : [],
    [feedMatchesLanguage, languageFeed]
  );
  const tracksError = feedMatchesLanguage ? languageFeed.error : null;
  const isLoadingTracks = !feedMatchesLanguage;
  const feedKey = `${preferredLanguage}:${selectedGenre ?? 'all'}`;
  const isLoadingMore = moreStatus?.key === feedKey && moreStatus.loading;
  const loadMoreError = moreStatus?.key === feedKey ? moreStatus.error : undefined;

  const loadMoreSongs = async () => {
    if (!feedMatchesLanguage || !languageFeed?.hasMoreRecommendations || isLoadingMore) return;
    const offset = languageFeed.recommendationOffset;
    setMoreStatus({ key: feedKey, loading: true });
    try {
      const nextSongs = await getAudiusRecommendationsForLanguage(preferredLanguage, 12, selectedGenre, offset);
      const existing = new Set(languageFeed.recommended.map((track) => track.id));
      const added = nextSongs.map(toTrack).filter((track) => !existing.has(track.id));
      setLanguageFeed((current) => {
        if (!current || current.language !== preferredLanguage || current.genre !== selectedGenre) return current;
        const currentIds = new Set(current.recommended.map((track) => track.id));
        return {
          ...current,
          recommended: [...current.recommended, ...added.filter((track) => !currentIds.has(track.id))],
          recommendationOffset: offset + 12,
          hasMoreRecommendations: nextSongs.length === 12,
        };
      });
      setMoreStatus({ key: feedKey, loading: false });
    } catch (error) {
      setMoreStatus({
        key: feedKey,
        loading: false,
        error: error instanceof Error ? error.message : 'Could not load more songs.',
      });
    }
  };

  return (
    <ScreenContainer glowColor="rgba(139, 92, 246, 0.25)">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        {/* Top bar */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.userName}>
              {user?.displayName ?? 'Listener'}
            </Text>
          </View>
          <BrandLogo size="sm" />
        </View>

        <View style={styles.genreSection}>
          <Text style={styles.genreLabel}>Browse by genre</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.genreList}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: selectedGenre === undefined }}
              onPress={() => setSelectedGenre(undefined)}
              style={[styles.genreChip, selectedGenre === undefined && styles.genreChipSelected]}>
              <Text style={[styles.genreChipText, selectedGenre === undefined && styles.genreChipTextSelected]}>All genres</Text>
            </Pressable>
            {ISAI_GENRES.map((genre) => {
              const selected = selectedGenre === genre;
              return (
                <Pressable
                  key={genre}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setSelectedGenre(genre)}
                  style={[styles.genreChip, selected && styles.genreChipSelected]}>
                  <Text style={[styles.genreChipText, selected && styles.genreChipTextSelected]}>{genre}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Trending songs */}
        <View style={styles.section}>
          <SectionHeader
            title={`Trending ${preferredLanguage}${selectedGenre ? ` ${selectedGenre}` : ''} Songs`}
            actionLabel="Play all"
            onActionPress={() => {
              if (trending[0]) {
                playTrack(trending[0], trending);
                router.push(`/player/${trending[0].id}`);
              }
            }}
          />
          {isLoadingTracks ? <View style={styles.statusBox}><ActivityIndicator color={Colors.greenLight} /><Text style={styles.statusText}>Finding playable tracks…</Text></View> : null}
          {!isLoadingTracks && tracksError ? <View style={styles.statusBox}><Text style={styles.statusText}>{tracksError}</Text><Text style={styles.statusHint}>Check your connection and try again.</Text></View> : null}
          {!isLoadingTracks && !tracksError && !trending.length ? <View style={styles.statusBox}><Text style={styles.statusText}>No playable tracks are available right now.</Text></View> : null}
          <View style={styles.trackList}>
            {trending.map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                isActive={currentTrack?.id === track.id}
                isPlaying={isPlaying}
                liked={isLiked(track.id)}
                onPress={() => playTrack(track, trending)}
                onAddToQueue={() => addToQueue(track)}
                onToggleLike={() => toggleLike(track.id, track)}
              />
            ))}
          </View>
        </View>
        <View style={styles.section}>
          <SectionHeader
            title={`Recommended ${selectedGenre ? `${selectedGenre} ` : ''}Songs`}
            actionLabel="Search"
            onActionPress={() => router.push('/(tabs)/search')}
          />
          {isLoadingTracks ? <View style={styles.statusBox}><ActivityIndicator color={Colors.greenLight} /><Text style={styles.statusText}>Finding recommendations…</Text></View> : null}
          {!isLoadingTracks && !tracksError && !recommended.length ? <View style={styles.statusBox}><Text style={styles.statusText}>No more recommendations for {preferredLanguage} right now.</Text></View> : null}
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
          {loadMoreError ? <Text style={styles.statusHint}>{loadMoreError}</Text> : null}
          {feedMatchesLanguage && languageFeed.hasMoreRecommendations ? (
            <Pressable
              accessibilityRole="button"
              disabled={isLoadingMore}
              onPress={() => void loadMoreSongs()}
              style={styles.loadMoreButton}>
              {isLoadingMore ? <ActivityIndicator size="small" color={Colors.greenLight} /> : null}
              <Text style={styles.loadMoreText}>{isLoadingMore ? 'Loading...' : `Load more ${preferredLanguage} songs`}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </ScreenContainer>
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
    year: song.releaseDate ? new Date(song.releaseDate).getFullYear() : new Date().getFullYear(),
    artwork: song.artworkUrl ? { uri: song.artworkUrl } : undefined,
    accentColor: '#1DB954',
    audioUrl: song.playableAudioUrl,
    isPlayable: song.isPlayable,
    provider: song.provider,
    providerId: song.providerId,
  };
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Layout.miniPlayerHeight + Spacing.xxxl + 18,
    gap: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  greeting: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.medium,
  },
  userName: {
    color: Colors.textPrimary,
    fontSize: Typography.size.xxl + 2,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: -0.5,
  },
  genreSection: {
    gap: Spacing.sm,
  },
  genreLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
  genreList: {
    gap: Spacing.sm,
    paddingRight: Spacing.lg,
  },
  genreChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: 99,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  genreChipSelected: {
    backgroundColor: Colors.green,
    borderColor: Colors.green,
  },
  genreChipText: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs + 1,
    fontWeight: Typography.weight.semibold,
  },
  genreChipTextSelected: {
    color: Colors.textInverse,
  },
  section: {
    gap: 2,
  },
  trackList: {
    gap: Spacing.xs,
  },
  statusBox: {
    minHeight: 76,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.lg,
  },
  statusText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    fontSize: Typography.size.sm,
  },
  statusHint: {
    color: Colors.textMuted,
    textAlign: 'center',
    fontSize: Typography.size.xs,
  },
  loadMoreButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: 99,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  loadMoreText: {
    color: Colors.greenLight,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
});
