import { Colors, Radius } from '@/constants';
import { Ionicons } from '@expo/vector-icons';
import { Image, ImageSource, ImageStyle } from 'expo-image';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface ArtworkProps {
  source?: ImageSource;
  style?: StyleProp<ViewStyle>;
  iconSize?: number;
}

export function Artwork({ source, style, iconSize = 22 }: ArtworkProps) {
  if (source) {
    return (
      <Image
        source={source}
        style={style as StyleProp<ImageStyle>}
        contentFit="cover"
        transition={180}
      />
    );
  }
  return (
    <View style={[styles.placeholder, style]}>
      <Ionicons name="musical-notes-outline" size={iconSize} color={Colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.sm,
  },
});
