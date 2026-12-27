import { Colors, Radius, Spacing, Typography } from '@/constants';
import { MoodCategory } from '@/types';
import { LinearGradient } from 'expo-linear-gradient';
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
      style={({ pressed }) => [styles.wrapper, pressed && { opacity: 0.85 }]}>
      <LinearGradient
        colors={mood.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.tile}>
        <Text style={styles.title}>{mood.title}</Text>
        <Text style={styles.subtitle}>{mood.subtitle}</Text>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    minHeight: 96,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tile: {
    flex: 1,
    padding: Spacing.md + 2,
    justifyContent: 'space-between',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.md + 1,
    fontWeight: Typography.weight.bold,
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.medium,
  },
});
