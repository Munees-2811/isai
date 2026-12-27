import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { Artwork } from '@/components/music';
import { usePlayer } from '@/hooks';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

export function MiniPlayer() {
  const {
    currentTrack,
    isPlaying,
    progressSec,
    durationSec,
    isBuffering,
    togglePlayPause,
    playNext,
  } = usePlayer();

  if (!currentTrack) return null;

  const progressPct = durationSec > 0 ? Math.min(100, Math.max(0, (progressSec / durationSec) * 100)) : 0;

  const openFullPlayer = () => {
    router.push(`/player/${currentTrack.id}`);
  };

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Pressable onPress={openFullPlayer} style={styles.trackButton} accessibilityLabel={`Open player for ${currentTrack.title}`}>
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
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {}
              );
              togglePlayPause();
            }}
            hitSlop={10}
            style={styles.playBtn}
            accessibilityLabel={isBuffering ? 'Buffering' : isPlaying ? 'Pause' : 'Play'}>
            {isBuffering ? <ActivityIndicator size="small" color={Colors.textInverse} /> : <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={20}
              color={Colors.textInverse}
              style={!isPlaying ? { marginLeft: 2 } : undefined}
            />}
          </Pressable>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {}
              );
              playNext();
            }}
            hitSlop={10}
            accessibilityLabel="Next track">
            <Ionicons
              name="play-skip-forward"
              size={22}
              color={Colors.textPrimary}
            />
          </Pressable>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: Layout.miniPlayerHeight,
    marginHorizontal: Spacing.sm + 2,
    marginBottom: Spacing.sm,
    borderRadius: Radius.lg,
    backgroundColor: '#171522',
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm + 2,
    gap: Spacing.md,
  },
  trackButton: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  art: {
    width: 44,
    height: 44,
    borderRadius: Radius.sm + 2,
    backgroundColor: Colors.surfaceElevated,
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.sm + 1,
    fontWeight: Typography.weight.bold,
  },
  artist: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingRight: Spacing.xs,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    height: 2.5,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.greenLight,
  },
});
