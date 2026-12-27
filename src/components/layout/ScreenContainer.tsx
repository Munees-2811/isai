import { Colors } from '@/constants';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface ScreenContainerProps {
  children: React.ReactNode;
  glowColor?: string;
  style?: ViewStyle;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}

export function ScreenContainer({
  children,
  glowColor = 'rgba(139, 92, 246, 0.22)',
  style,
  edges = ['top'],
}: ScreenContainerProps) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[glowColor, 'rgba(9, 9, 11, 0.0)']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.8, y: 0.42 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <SafeAreaView style={[styles.safe, style]} edges={edges}>
        {children}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  safe: {
    flex: 1,
  },
});
