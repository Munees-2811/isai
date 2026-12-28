import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import * as Haptics from 'expo-haptics';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GradientButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'brand' | 'green' | 'purple' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function GradientButton({
  label,
  onPress,
  variant = 'brand',
  loading = false,
  disabled = false,
  style,
}: GradientButtonProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.set(withSpring(0.97, { damping: 16, stiffness: 320 }));
  };

  const handlePressOut = () => {
    scale.set(withSpring(1, { damping: 16, stiffness: 320 }));
  };

  const handlePress = () => {
    if (disabled || loading) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  const isGhost = variant === 'ghost' || variant === 'purple';
  const indicatorColor = isGhost ? Colors.textPrimary : Colors.textInverse;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      style={[
        styles.base,
        isGhost ? styles.ghost : styles.primary,
        animatedStyle,
        (disabled || loading) && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={indicatorColor} />
      ) : (
        <Text
          style={[
            styles.label,
            isGhost ? styles.ghostLabel : styles.primaryLabel,
          ]}>
          {label}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    height: Layout.buttonHeight,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  primary: {
    backgroundColor: Colors.accent,
  },
  ghost: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  label: {
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.md,
    letterSpacing: 0.2,
  },
  primaryLabel: {
    color: Colors.textInverse,
  },
  ghostLabel: {
    color: Colors.textPrimary,
  },
  disabled: {
    opacity: 0.5,
  },
});
