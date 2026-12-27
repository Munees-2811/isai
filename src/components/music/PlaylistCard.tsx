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
  width = 164,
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
        scale.value = withSpring(0.96, { damping: 16, stiffness: 300 });
      }}
      onPressOut={() => {
        scale.value = withSpring(1, { damping: 16, stiffness: 300 });
      }}
      style={[styles.card, { width }, animatedStyle]}>
      <View style={[styles.artWrap, { width, height: width }]}>
        <Image
          source={playlist.artwork}
          style={styles.art}
          contentFit="cover"
          transition={200}
        />
        <View
          style={[
            styles.playBadge,
            { backgroundColor: Colors.green },
          ]}>
          <Ionicons name="play" size={16} color={Colors.textInverse} />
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
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  art: {
    width: '100%',
    height: '100%',
  },
  playBadge: {
    position: 'absolute',
    right: Spacing.sm + 2,
    bottom: Spacing.sm + 2,
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.bold,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs + 1,
    lineHeight: 16,
  },
});
