import { EqualizerBars } from '@/components/player';
import { Artwork } from '@/components/music';
import { Colors, Radius, Spacing, Typography } from '@/constants';
import { usePlayer } from '@/hooks';
import { formatDuration, formatPlays } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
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
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const ART_SIZE = Math.min(SCREEN_WIDTH - Spacing.xxl * 2, 340);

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

  const [barWidth, setBarWidth] = useState(SCREEN_WIDTH - Spacing.xxl * 2);
  const [queueOpen, setQueueOpen] = useState(false);
  const artScale = useSharedValue(isPlaying ? 1 : 0.92);

  useEffect(() => {
    artScale.value = withSpring(isPlaying ? 1 : 0.92, {
      damping: 14,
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
        <Text style={styles.fallbackText}>Track not found.</Text>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: Colors.greenLight }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const liked = isLiked(track.id);
  const progressRatio = Math.min(
    1,
    Math.max(0, progressSec / (durationSec || track.durationSec))
  );

  const handleBarLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const handleScrub = (locationX: number) => {
    if (barWidth <= 0) return;
    const ratio = Math.min(1, Math.max(0, locationX / barWidth));
    seekTo(Math.floor(ratio * track.durationSec));
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[track.accentColor, '#14111F', Colors.background]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.72 }}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.iconBtn}>
            <Ionicons name="chevron-down" size={26} color={Colors.textPrimary} />
          </Pressable>
          <View style={styles.topCenter}>
            <Text style={styles.topLabel}>PLAYING FROM ISAI</Text>
            <Text style={styles.topAlbum} numberOfLines={1}>
              {track.album}
            </Text>
          </View>
          <View style={styles.eqWrap}>
            <EqualizerBars active={isPlaying} color={Colors.greenLight} size="sm" />
          </View>
        </View>

        {/* Artwork */}
        <View style={styles.artworkStage}>
          <Animated.View style={[styles.artworkCard, artAnimatedStyle]}>
            <Artwork source={track.artwork} style={styles.artwork} iconSize={52} />
          </Animated.View>
        </View>

        {/* Track info + like */}
        <View style={styles.infoRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title} numberOfLines={1}>
              {track.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {track.artist} • {track.language} • {formatPlays(track.plays)} plays
            </Text>
          </View>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
                () => {}
              );
              toggleLike(track.id, track);
            }}
            hitSlop={12}>
            <Ionicons
              name={liked ? 'heart' : 'heart-outline'}
              size={28}
              color={liked ? Colors.greenLight : Colors.textSecondary}
            />
          </Pressable>
        </View>

        {isBuffering ? <Text style={styles.statusText}>Buffering audio…</Text> : null}
        {playbackError ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{playbackError}</Text>
            {track.audioUrl ? <Pressable onPress={retryPlayback}><Text style={styles.retryText}>Retry</Text></Pressable> : null}
          </View>
        ) : null}

        {/* Progress Bar */}
        <View style={styles.progressSection}>
          <Pressable
            onLayout={handleBarLayout}
            onPress={(e) => handleScrub(e.nativeEvent.locationX)}
            style={styles.scrubHitArea}>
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
                { left: Math.max(0, barWidth * progressRatio - 6) },
              ]}
            />
          </Pressable>
          <View style={styles.timeRow}>
            <Text style={styles.timeText}>{formatDuration(progressSec)}</Text>
            <Text style={styles.timeText}>
              {formatDuration(durationSec || track.durationSec)}
            </Text>
          </View>
        </View>

        {/* Transport Controls */}
        <View style={styles.controls}>
          <Pressable onPress={toggleShuffle} hitSlop={12}>
            <Ionicons
              name="shuffle"
              size={24}
              color={isShuffle ? Colors.greenLight : Colors.textSecondary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {}
              );
              playPrevious();
            }}
            hitSlop={12}>
            <Ionicons
              name="play-skip-back"
              size={34}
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
            style={styles.playButton}>
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={34}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 3 } : undefined}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {}
              );
              playNext();
            }}
            hitSlop={12}>
            <Ionicons
              name="play-skip-forward"
              size={34}
              color={Colors.textPrimary}
            />
          </Pressable>

          <Pressable onPress={cycleRepeatMode} hitSlop={12}>
            <View>
              <Ionicons
                name="repeat"
                size={24}
                color={
                  repeatMode !== 'off'
                    ? Colors.greenLight
                    : Colors.textSecondary
                }
              />
              {repeatMode === 'one' ? (
                <View style={styles.repeatDot} />
              ) : null}
            </View>
          </Pressable>
        </View>

        <View style={styles.secondaryActions}>
          <Pressable onPress={() => setQueueOpen(true)} style={styles.secondaryButton} accessibilityLabel="Open playback queue">
            <Ionicons name="list" size={19} color={Colors.greenLight} />
            <Text style={styles.secondaryButtonText}>Queue ({queue.length})</Text>
          </Pressable>
          {track.lyrics && track.lyricsLicenseUrl ? (
            <View style={styles.lyrics}>
              <Text style={styles.lyricsHeading}>Lyrics</Text>
              <Text style={styles.lyricsBody}>{track.lyrics}</Text>
              {track.lyricsAttribution ? <Text style={styles.lyricsAttribution}>{track.lyricsAttribution}</Text> : null}
            </View>
          ) : null}
        </View>
      </SafeAreaView>

      <Modal visible={queueOpen} transparent animationType="slide" onRequestClose={() => setQueueOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.queueSheet}>
            <View style={styles.queueHeadingRow}>
              <View>
                <Text style={styles.queueHeading}>Playback queue</Text>
                <Text style={styles.queueSubheading}>{queue.length} tracks</Text>
              </View>
              <Pressable onPress={() => setQueueOpen(false)} hitSlop={12} accessibilityLabel="Close queue">
                <Ionicons name="close" size={24} color={Colors.textPrimary} />
              </Pressable>
            </View>
            {queue.length ? (
              <ScrollView contentContainerStyle={styles.queueList}>
                {queue.map((item, index) => (
                  <View key={`${item.id}-${index}`} style={[styles.queueItem, item.id === track.id && styles.queueItemActive]}>
                    <Artwork source={item.artwork} style={styles.queueArtwork} iconSize={18} />
                    <Pressable style={styles.queueItemInfo} onPress={() => { playTrack(item, queue); setQueueOpen(false); }}>
                      <Text numberOfLines={1} style={styles.queueItemTitle}>{item.title}</Text>
                      <Text numberOfLines={1} style={styles.queueItemArtist}>{item.artist}{item.id === track.id ? ' · Now playing' : ''}</Text>
                    </Pressable>
                    <Pressable onPress={() => removeFromQueue(item.id)} hitSlop={10} accessibilityLabel={`Remove ${item.title} from queue`}>
                      <Ionicons name="remove-circle-outline" size={22} color={Colors.textMuted} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : <Text style={styles.queueEmpty}>Your queue is empty.</Text>}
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
  },
  fallbackText: {
    color: Colors.textPrimary,
    fontSize: Typography.size.lg,
  },
  safe: {
    flex: 1,
    paddingHorizontal: Spacing.xxl,
    justifyContent: 'space-between',
    paddingBottom: Spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topCenter: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  topLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: Typography.weight.bold,
    letterSpacing: 1.4,
  },
  topAlbum: {
    color: Colors.textPrimary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.bold,
  },
  eqWrap: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artworkStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.xl,
  },
  artworkCard: {
    width: ART_SIZE,
    height: ART_SIZE,
    borderRadius: Radius.xxl,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 18,
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.xxl + 2,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: -0.5,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm + 1,
  },
  progressSection: {
    marginTop: Spacing.xl,
    gap: Spacing.xs,
  },
  scrubHitArea: {
    height: 28,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.greenLight,
  },
  thumb: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: Radius.full,
    backgroundColor: Colors.textPrimary,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeText: {
    color: Colors.textMuted,
    fontSize: Typography.size.xs,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  playButton: {
    width: 74,
    height: 74,
    borderRadius: Radius.full,
    backgroundColor: Colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.green,
    shadowOpacity: 0.4,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  repeatDot: {
    position: 'absolute',
    bottom: -5,
    alignSelf: 'center',
    width: 4,
    height: 4,
    borderRadius: Radius.full,
    backgroundColor: Colors.greenLight,
  },
  statusText: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs,
    textAlign: 'center',
  },
  errorBox: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  errorText: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs,
    textAlign: 'center',
  },
  retryText: {
    color: Colors.greenLight,
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.bold,
  },
  secondaryActions: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  secondaryButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
  },
  secondaryButtonText: {
    color: Colors.textPrimary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
  lyrics: {
    maxHeight: 130,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  lyricsHeading: {
    color: Colors.textPrimary,
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.bold,
    marginBottom: Spacing.xs,
  },
  lyricsBody: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
    lineHeight: 21,
  },
  lyricsAttribution: {
    color: Colors.textMuted,
    fontSize: Typography.size.xs,
    marginTop: Spacing.sm,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.56)',
  },
  queueSheet: {
    maxHeight: '76%',
    minHeight: 240,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopLeftRadius: Radius.xxl,
    borderTopRightRadius: Radius.xxl,
    backgroundColor: Colors.surface,
  },
  queueHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  queueHeading: {
    color: Colors.textPrimary,
    fontSize: Typography.size.lg,
    fontWeight: Typography.weight.bold,
  },
  queueSubheading: {
    color: Colors.textMuted,
    fontSize: Typography.size.xs,
    marginTop: 2,
  },
  queueList: {
    gap: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  queueItem: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
  },
  queueItemActive: {
    backgroundColor: 'rgba(29,185,84,0.12)',
  },
  queueArtwork: {
    width: 42,
    height: 42,
    borderRadius: Radius.sm,
    backgroundColor: Colors.surfaceElevated,
  },
  queueItemInfo: {
    flex: 1,
    gap: 2,
  },
  queueItemTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
  queueItemArtist: {
    color: Colors.textMuted,
    fontSize: Typography.size.xs,
  },
  queueEmpty: {
    color: Colors.textMuted,
    paddingVertical: Spacing.xl,
    textAlign: 'center',
  },
});
