import { Colors, Spacing, Typography } from '@/constants';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
}

export function SectionHeader({
  title,
  actionLabel,
  onActionPress,
}: SectionHeaderProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable
          onPress={onActionPress}
          hitSlop={10}
          style={({ pressed }) => [pressed && { opacity: 0.7 }]}>
          <Text style={styles.action}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginBottom: Spacing.sm + 4,
  },
  title: {
    flex: 1,
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xl,
    lineHeight: 26,
    letterSpacing: -0.3,
  },
  action: {
    color: Colors.accent,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
});
