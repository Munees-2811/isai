import { EqualizerBars } from '@/components/player';
import { Artwork } from '@/components/music';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { usePlayer } from '@/hooks';
import { formatDuration, formatPlays } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ART_SIZE = Math.min(SCREEN_WIDTH - Layout.screenPadding * 2, 340);

export default function PlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    currentTrack,
    queue,
    isPlaying,
    isBuffering,
    playbackError,
    durationSec,
    progressSec,
    isShuffle,
    repeatMode,
    playTrack,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    removeFromQueue,
    retryPlayback,
    isLiked,
    toggleLike,
  } = usePlayer();

  const [barWidth, setBarWidth] = useState(SCREEN_WIDTH - Layout.screenPadding * 2);
  const [queueOpen, setQueueOpen] = useState(false);
  const artScale = useSharedValue(isPlaying ? 1 : 0.94);

  useEffect(() => {
    artScale.value = withSpring(isPlaying ? 1 : 0.94, {
      damping: 15,
      stiffness: 180,
    });
  }, [isPlaying, artScale]);

  const artAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: artScale.value }],
  }));

  const track = currentTrack?.id === id ? currentTrack : null;

  if (!track) {
    return (
      <View style={styles.fallback}>
        <Ionicons
          name="musical-notes-outline"
          size={36}
          color={Colors.textMuted}
        />
        <Text style={styles.fallbackText}>Track not found.</Text>
        <Pressable
          onPress={() => router.back()}
          style={styles.fallbackButton}>
          <Text style={styles.fallbackButtonText}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const liked = isLiked(track.id);
  const totalDuration = durationSec || track.durationSec || 0;
  const progressRatio =
    totalDuration > 0
      ? Math.min(1, Math.max(0, progressSec / totalDuration))
      : 0;

  const handleBarLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const handleScrub = (locationX: number) => {
    if (barWidth <= 0 || totalDuration <= 0) return;
    const ratio = Math.min(1, Math.max(0, locationX / barWidth));
    seekTo(Math.floor(ratio * totalDuration));
  };

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.iconBtn}
            accessibilityLabel="Close player">
            <Ionicons name="chevron-down" size={24} color={Colors.textPrimary} />
          </Pressable>
          <View style={styles.topCenter}>
            <Text style={styles.topLabel}>NOW PLAYING</Text>
            <Text style={styles.topAlbum} numberOfLines={1}>
              {track.album}
            </Text>
          </View>
          <View style={styles.eqWrap}>
            <EqualizerBars active={isPlaying} color={Colors.accent} size="sm" />
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.body}>
          {/* Artwork Stage */}
          <Animated.View
            key={track.id}
            entering={FadeIn.duration(280)}
            style={styles.artworkStage}>
            <Animated.View style={[styles.artworkCard, artAnimatedStyle]}>
              <Artwork
                source={track.artwork}
                style={styles.artwork}
                iconSize={56}
              />
            </Animated.View>
          </Animated.View>

          {/* Song Title, Artist & Like */}
          <View style={styles.infoRow}>
            <View style={styles.infoText}>
              <Text style={styles.title} numberOfLines={1}>
                {track.title}
              </Text>
              <Text style={styles.artist} numberOfLines={1}>
                {track.artist}
                {track.language && track.language !== 'Unknown'
                  ? ` · ${track.language}`
                  : ''}
                {track.plays > 0 ? ` · ${formatPlays(track.plays)} plays` : ''}
              </Text>
            </View>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
                  () => {}
                );
                toggleLike(track.id, track);
              }}
              hitSlop={12}
              style={styles.likeBtn}
              accessibilityLabel={liked ? 'Unlike song' : 'Like song'}>
              <Ionicons
                name={liked ? 'heart' : 'heart-outline'}
                size={26}
                color={liked ? Colors.accent : Colors.textSecondary}
              />
            </Pressable>
          </View>

          {isBuffering ? (
            <View style={styles.statusRow}>
              <ActivityIndicator size="small" color={Colors.accent} />
              <Text style={styles.statusText}>Buffering audio…</Text>
            </View>
          ) : null}

          {playbackError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{playbackError}</Text>
              {track.audioUrl ? (
                <Pressable onPress={retryPlayback}>
                  <Text style={styles.retryText}>Retry</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Playback Progress Slider */}
          <View style={styles.progressSection}>
            <Pressable
              onLayout={handleBarLayout}
              onPress={(e) => handleScrub(e.nativeEvent.locationX)}
              style={styles.scrubHitArea}
              accessibilityLabel="Seek playback position">
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progressRatio * 100}%` },
                  ]}
                />
              </View>
              <View
                style={[
                  styles.thumb,
                  { left: Math.max(0, Math.min(barWidth - 14, barWidth * progressRatio - 7)) },
                ]}
              />
            </Pressable>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatDuration(progressSec)}</Text>
              <Text style={styles.timeText}>{formatDuration(totalDuration)}</Text>
            </View>
          </View>

          {/* Primary Controls */}
          <View style={styles.controls}>
            <Pressable
              onPress={toggleShuffle}
              hitSlop={12}
              accessibilityLabel="Toggle shuffle">
              <Ionicons
                name="shuffle"
                size={22}
                color={isShuffle ? Colors.accent : Colors.textSecondary}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {}
                );
                playPrevious();
              }}
              hitSlop={12}
              accessibilityLabel="Previous track">
              <Ionicons
                name="play-skip-back"
                size={32}
                color={Colors.textPrimary}
              />
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
                  () => {}
                );
                togglePlayPause();
              }}
              style={({ pressed }) => [
                styles.playButton,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}>
              {isBuffering ? (
                <ActivityIndicator color={Colors.textInverse} size="small" />
              ) : (
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={32}
                  color={Colors.textInverse}
                  style={!isPlaying ? { marginLeft: 3 } : undefined}
                />
              )}
            </Pressable>

            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {}
                );
                playNext();
              }}
              hitSlop={12}
              accessibilityLabel="Next track">
              <Ionicons
                name="play-skip-forward"
                size={32}
                color={Colors.textPrimary}
              />
            </Pressable>

            <Pressable
              onPress={cycleRepeatMode}
              hitSlop={12}
              accessibilityLabel="Cycle repeat mode">
              <View style={styles.repeatWrap}>
                <Ionicons
                  name="repeat"
                  size={22}
                  color={
                    repeatMode !== 'off' ? Colors.accent : Colors.textSecondary
                  }
                />
                {repeatMode === 'one' ? (
                  <View style={styles.repeatDot} />
                ) : null}
              </View>
            </Pressable>
          </View>

          {/* Secondary Action: Queue */}
          <View style={styles.secondaryRow}>
            <Pressable
              onPress={() => setQueueOpen(true)}
              style={({ pressed }) => [
                styles.queueButton,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityLabel="Open playback queue">
              <Ionicons name="list" size={18} color={Colors.accent} />
              <Text style={styles.queueButtonText}>Queue · {queue.length}</Text>
            </Pressable>
          </View>

          {/* Lyrics Card (when licensed lyrics are present) */}
          {track.lyrics && track.lyricsLicenseUrl ? (
            <View style={styles.lyricsCard}>
              <Text style={styles.lyricsHeading}>Lyrics</Text>
              <Text style={styles.lyricsBody}>{track.lyrics}</Text>
              {track.lyricsAttribution ? (
                <Text style={styles.lyricsAttribution}>
                  {track.lyricsAttribution}
                </Text>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {/* Queue Modal */}
      <Modal
        visible={queueOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setQueueOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.queueSheet}>
            <View style={styles.queueHeadingRow}>
              <View>
                <Text style={styles.queueHeading}>Up Next</Text>
                <Text style={styles.queueSubheading}>
                  {queue.length} {queue.length === 1 ? 'track' : 'tracks'} in
                  queue
                </Text>
              </View>
              <Pressable
                onPress={() => setQueueOpen(false)}
                hitSlop={12}
                accessibilityLabel="Close queue">
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </Pressable>
            </View>
            {queue.length ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.queueList}>
                {queue.map((item, index) => {
                  const active = item.id === track.id;
                  return (
                    <View
                      key={`${item.id}-${index}`}
                      style={[styles.queueItem, active && styles.queueItemActive]}>
                      <Artwork
                        source={item.artwork}
                        style={styles.queueArtwork}
                        iconSize={18}
                      />
                      <Pressable
                        style={styles.queueItemInfo}
                        onPress={() => {
                          playTrack(item, queue);
                          setQueueOpen(false);
                        }}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.queueItemTitle,
                            active && { color: Colors.accent },
                          ]}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.queueItemArtist}>
                          {item.artist}
                          {active ? ' · Now playing' : ''}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => removeFromQueue(item.id)}
                        hitSlop={10}
                        accessibilityLabel={`Remove ${item.title} from queue`}>
                        <Ionicons
                          name="remove-circle-outline"
                          size={21}
                          color={Colors.textMuted}
                        />
                      </Pressable>
                    </View>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.queueEmpty}>Your queue is empty.</Text>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  fallback: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Layout.screenPadding,
  },
  fallbackText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.lg,
  },
  fallbackButton: {
    height: 44,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
  },
  fallbackButtonText: {
    color: Colors.textInverse,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
  safe: {
    flex: 1,
    paddingHorizontal: Layout.screenPadding,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: Spacing.sm,
  },
  topLabel: {
    color: Colors.textMuted,
    fontFamily: Typography.font.bold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  topAlbum: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  eqWrap: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl,
    gap: Spacing.lg,
  },
  artworkStage: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  artworkCard: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 14,
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  infoText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  artist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  likeBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  statusText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
  },
  errorBox: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.sm + 4,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorSoft,
  },
  errorText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    flexShrink: 1,
  },
  retryText: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xs,
  },
  progressSection: {
    gap: Spacing.xs,
  },
  scrubHitArea: {
    height: 28,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.borderStrong,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.background,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    color: Colors.textMuted,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
  },
  playButton: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  repeatWrap: {
    alignItems: 'center',
  },
  repeatDot: {
    position: 'absolute',
    bottom: -6,
    width: 4,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
  },
  secondaryRow: {
    alignItems: 'center',
  },
  queueButton: {
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  queueButtonText: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  lyricsCard: {
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.xs,
  },
  lyricsHeading: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  lyricsBody: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
    lineHeight: 22,
  },
  lyricsAttribution: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    marginTop: Spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: Colors.overlay,
  },
  queueSheet: {
    maxHeight: '76%',
    minHeight: 240,
    padding: Layout.screenPadding,
    paddingBottom: Spacing.xl,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    backgroundColor: Colors.secondaryBackground,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  queueHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  queueHeading: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.lg,
  },
  queueSubheading: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    marginTop: 2,
  },
  queueList: {
    gap: 4,
    paddingBottom: Spacing.md,
  },
  queueItem: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
  },
  queueItemActive: {
    backgroundColor: Colors.accentSoft,
  },
  queueArtwork: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  queueItemInfo: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  queueItemTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  queueItemArtist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  queueEmpty: {
    color: Colors.textMuted,
    fontFamily: Typography.font.regular,
    paddingVertical: Spacing.xl,
    textAlign: 'center',
  },
});
