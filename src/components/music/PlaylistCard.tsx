import { Colors, Radius, Spacing, Typography } from '@/constants';
import { Playlist } from '@/types';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface PlaylistCardProps {
  playlist: Playlist;
  width?: number;
  onPress: () => void;
}

export function PlaylistCard({
  playlist,
  width = 156,
  onPress,
}: PlaylistCardProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={() => {
        scale.set(withSpring(0.96, { damping: 16, stiffness: 300 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 16, stiffness: 300 }));
      }}
      style={[styles.card, { width }, animatedStyle]}>
      <View style={[styles.artWrap, { width, height: width }]}>
        <Image
          source={playlist.artwork}
          style={styles.art}
          contentFit="cover"
          transition={200}
        />
        <View style={styles.playBadge}>
          <Ionicons
            name="play"
            size={15}
            color={Colors.textInverse}
            style={{ marginLeft: 2 }}
          />
        </View>
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {playlist.title}
      </Text>
      <Text style={styles.subtitle} numberOfLines={2}>
        {playlist.subtitle}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
  },
  artWrap: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  art: {
    width: '100%',
    height: '100%',
  },
  playBadge: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
    fontSize: 14.5,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    lineHeight: 16,
  },
});
