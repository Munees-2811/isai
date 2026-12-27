import { Colors, Radius, Spacing, Typography } from '@/constants';
import { Artwork } from './Artwork';
import { Track } from '@/types';
import { formatDuration } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EqualizerBars } from '../player/EqualizerBars';

interface TrackRowProps {
  track: Track;
  isActive?: boolean;
  isPlaying?: boolean;
  liked?: boolean;
  onPress: () => void;
  onToggleLike?: () => void;
  onAddToQueue?: () => void;
  disabled?: boolean;
}

export function TrackRow({
  track,
  isActive = false,
  isPlaying = false,
  liked = false,
  onPress,
  onToggleLike,
  onAddToQueue,
  disabled = false,
}: TrackRowProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        isActive && styles.activeRow,
        pressed && styles.pressedRow,
      ]}>
      <View style={styles.artWrap}>
        <Artwork source={track.artwork} style={styles.art} />
        {isActive && isPlaying ? (
          <View style={styles.playingOverlay}>
            <EqualizerBars active color={Colors.greenLight} size="sm" />
          </View>
        ) : null}
      </View>

      <View style={styles.info}>
        <Text
          style={[styles.title, isActive && styles.activeTitle]}
          numberOfLines={1}>
          {track.title}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {track.artist} • {track.language}
        </Text>
      </View>

      <Text style={styles.duration}>
        {disabled ? 'Unavailable' : track.isPlayable === false ? (track.audioUrl ? 'Preview' : track.provider ? 'Refresh source' : 'Unavailable') : formatDuration(track.durationSec)}
      </Text>

      {onAddToQueue ? (
        <Pressable onPress={onAddToQueue} hitSlop={10} accessibilityLabel={`Add ${track.title} to queue`}>
          <Ionicons name="add-circle-outline" size={22} color={Colors.textSecondary} />
        </Pressable>
      ) : null}

      {onToggleLike ? (
        <Pressable
          onPress={onToggleLike}
          hitSlop={10}
          accessibilityLabel={liked ? 'Remove from liked songs' : 'Like song'}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={20}
            color={liked ? Colors.green : Colors.textMuted}
          />
        </Pressable>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.md,
    gap: Spacing.md,
  },
  activeRow: {
    backgroundColor: Colors.purpleSoft,
  },
  pressedRow: {
    backgroundColor: Colors.surfaceHighlight,
  },
  artWrap: {
    width: 52,
    height: 52,
    borderRadius: Radius.sm + 2,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  art: {
    width: '100%',
    height: '100%',
  },
  playingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(9, 9, 11, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.semibold,
  },
  activeTitle: {
    color: Colors.greenLight,
  },
  meta: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
  },
  duration: {
    color: Colors.textMuted,
    fontSize: Typography.size.xs + 1,
    fontVariant: ['tabular-nums'],
  },
});
