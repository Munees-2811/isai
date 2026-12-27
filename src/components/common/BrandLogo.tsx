import { Colors, Radius, Spacing, Typography } from '@/constants';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ size = 'md', showTagline = false }: BrandLogoProps) {
  const iconSize = size === 'sm' ? 32 : size === 'lg' ? 64 : 44;
  const titleSize =
    size === 'sm'
      ? Typography.size.xl
      : size === 'lg'
        ? Typography.size.display + 6
        : Typography.size.xxl + 2;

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
    gap: Spacing.md,
  },
  iconWrap: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
  },
  title: {
    color: Colors.textPrimary,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: 3,
  },
  tagline: {
    color: Colors.purpleLight,
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.semibold,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    marginTop: -2,
  },
});
