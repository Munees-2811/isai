import { Colors } from '@/constants';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface EqualizerBarsProps {
  active: boolean;
  color?: string;
  size?: 'sm' | 'md';
}

function Bar({
  active,
  minH,
  maxH,
  duration,
  color,
  width,
}: {
  active: boolean;
  minH: number;
  maxH: number;
  duration: number;
  color: string;
  width: number;
}) {
  const height = useSharedValue(minH);

  useEffect(() => {
    if (active) {
      height.value = withRepeat(
        withSequence(
          withTiming(maxH, { duration }),
          withTiming(minH, { duration })
        ),
        -1,
        true
      );
    } else {
      height.value = withTiming(minH, { duration: 180 });
    }
  }, [active, duration, height, maxH, minH]);

  const animatedStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          borderRadius: width,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export function EqualizerBars({
  active,
  color = Colors.green,
  size = 'sm',
}: EqualizerBarsProps) {
  const width = size === 'sm' ? 3 : 4;
  const max = size === 'sm' ? 16 : 24;

  return (
    <View style={[styles.container, { height: max }]}>
      <Bar active={active} minH={5} maxH={max * 0.85} duration={360} color={color} width={width} />
      <Bar active={active} minH={4} maxH={max} duration={280} color={color} width={width} />
      <Bar active={active} minH={6} maxH={max * 0.65} duration={410} color={color} width={width} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
});
