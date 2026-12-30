import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { Artwork } from '@/components/music';
import { usePlayer } from '@/hooks';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOutDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedView = Animated.createAnimatedComponent(View);

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    progressSec,
    durationSec,
    isBuffering,
    togglePlayPause,
    playNext,
    dismissPlayer,
  } = usePlayer();

  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  if (!currentTrack) return null;

  const progressPct =
    durationSec > 0 ? Math.min(100, Math.max(0, (progressSec / durationSec) * 100)) : 0;

  const openFullPlayer = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push(`/player/${currentTrack.id}`);
  };

  return (
    <AnimatedView
      entering={FadeInDown.duration(280).springify().damping(18)}
      exiting={FadeOutDown.duration(200)}
      style={[styles.container, animatedStyle]}>
      <View style={styles.content}>
        <Pressable
          onPress={openFullPlayer}
          onPressIn={() => {
            scale.set(withSpring(0.98, { damping: 18, stiffness: 320 }));
          }}
          onPressOut={() => {
            scale.set(withSpring(1, { damping: 18, stiffness: 320 }));
          }}
          style={styles.trackButton}
          accessibilityLabel={`Open player for ${currentTrack.title}`}>
          <Artwork source={currentTrack.artwork} style={styles.art} iconSize={18} />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {currentTrack.title}
            </Text>
            <Text style={styles.artist} numberOfLines={1}>
              {currentTrack.artist}
            </Text>
          </View>
        </Pressable>

        <View style={styles.controls}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              togglePlayPause();
            }}
            hitSlop={10}
            style={styles.playBtn}
            accessibilityLabel={isBuffering ? 'Buffering' : isPlaying ? 'Pause' : 'Play'}>
            {isBuffering ? (
              <ActivityIndicator size="small" color={Colors.textInverse} />
            ) : (
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={18}
                color={Colors.textInverse}
                style={!isPlaying ? { marginLeft: 2 } : undefined}
              />
            )}
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              playNext();
            }}
            hitSlop={10}
            accessibilityLabel="Next track">
            <Ionicons name="play-skip-forward" size={21} color={Colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              dismissPlayer();
            }}
            hitSlop={10}
            style={styles.closeBtn}
            accessibilityLabel="Close mini player">
            <Ionicons name="close" size={20} color={Colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>
    </AnimatedView>
  );
}

const styles = StyleSheet.create({
  container: {
    height: Layout.miniPlayerHeight,
    marginHorizontal: Spacing.sm + 4,
    marginBottom: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 2,
    gap: Spacing.sm + 4,
  },
  trackButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  art: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.card,
  },
  textWrap: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14,
    lineHeight: 18,
  },
  artist: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    lineHeight: 16,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    paddingRight: Spacing.xs,
  },
  closeBtn: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2,
    backgroundColor: Colors.border,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
  },
});
