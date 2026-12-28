import { Colors, Radius, Spacing, Typography } from '@/constants';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ size = 'md', showTagline = false }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 32 : size === 'lg' ? 56 : 42;
  const titleSize =
    size === 'sm'
      ? Typography.size.lg
      : size === 'lg'
        ? 30
        : Typography.size.xxl;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.iconWrap,
          {
            width: iconSize,
            height: iconSize,
            borderRadius: iconSize * 0.28,
          },
        ]}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={{ width: iconSize, height: iconSize }}
          contentFit="cover"
        />
      </View>
      <View>
        <Text style={[styles.title, { fontSize: titleSize }]}>ISAI</Text>
        {showTagline ? (
          <Text style={styles.tagline}>Sound of India</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  iconWrap: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    borderRadius: Radius.md,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    letterSpacing: 2.5,
  },
  tagline: {
    color: Colors.accent,
    fontFamily: Typography.font.semibold,
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    marginTop: -2,
  },
});
