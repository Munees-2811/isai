import { Colors, Radius, Spacing, Typography } from '@/constants';
import { MoodCategory } from '@/types';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

interface MoodTileProps {
  mood: MoodCategory;
  onPress: () => void;
}

export function MoodTile({ mood, onPress }: MoodTileProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <Text style={styles.title} numberOfLines={1}>
        {mood.title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={1}>
        {mood.subtitle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minHeight: 88,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    justifyContent: 'space-between',
  },
  pressed: {
    backgroundColor: Colors.surfaceElevated,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
});
