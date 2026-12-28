import { Colors, Radius, Spacing, Typography } from '@/constants';
import { Artwork } from './Artwork';
import { Track } from '@/types';
import { formatDuration } from '@/utils/format';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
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
  const statusLabel = disabled
    ? 'Unavailable'
    : track.isPlayable === false
      ? track.audioUrl
        ? 'Preview'
        : track.provider
          ? 'Unavailable'
          : 'Unavailable'
      : track.durationSec > 0
        ? formatDuration(track.durationSec)
        : '';

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.row,
        isActive && styles.activeRow,
        pressed && !disabled && styles.pressedRow,
        disabled && styles.disabledRow,
      ]}>
      <View style={styles.artWrap}>
        <Artwork source={track.artwork} style={styles.art} iconSize={20} />
        {isActive && isPlaying ? (
          <View style={styles.playingOverlay}>
            <EqualizerBars active color={Colors.accent} size="sm" />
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
          {track.artist}
          {track.language && track.language !== 'Unknown' ? ` · ${track.language}` : ''}
        </Text>
      </View>

      {statusLabel ? <Text style={styles.duration}>{statusLabel}</Text> : null}

      {onAddToQueue ? (
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onAddToQueue();
          }}
          hitSlop={10}
          accessibilityLabel={`Add ${track.title} to queue`}>
          <Ionicons name="add-circle-outline" size={20} color={Colors.textMuted} />
        </Pressable>
      ) : null}

      {onToggleLike ? (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            onToggleLike();
          }}
          hitSlop={10}
          accessibilityLabel={liked ? 'Remove from liked songs' : 'Like song'}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={20}
            color={liked ? Colors.accent : Colors.textMuted}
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
    gap: Spacing.sm + 4,
  },
  activeRow: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pressedRow: {
    backgroundColor: Colors.surfaceElevated,
  },
  disabledRow: {
    opacity: 0.55,
  },
  artWrap: {
    width: 52,
    height: 52,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
  },
  art: {
    width: '100%',
    height: '100%',
  },
  playingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 17, 20, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14.5,
    lineHeight: 20,
  },
  activeTitle: {
    color: Colors.accent,
  },
  meta: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    lineHeight: 16,
  },
  duration: {
    color: Colors.textMuted,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
    fontVariant: ['tabular-nums'],
  },
});
