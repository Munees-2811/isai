import { BrandLogo, GradientButton } from '@/components/common';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth } from '@/hooks';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace('/(tabs)/home');
    }
  }, [isLoading, user]);

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={Colors.accent} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <SafeAreaView style={styles.safe}>
        <Animated.View
          entering={FadeInDown.duration(500)}
          style={styles.topBrand}>
          <BrandLogo size="md" showTagline />
        </Animated.View>

        <View style={styles.bottom}>
          <Animated.View entering={FadeInUp.delay(100).duration(500)}>
            <View style={styles.pill}>
              <View style={styles.pillDot} />
              <Text style={styles.pillText}>Tamil · Telugu · Malayalam · Hindi</Text>
            </View>
            <Text style={styles.headline}>
              Feel every beat of{'\n'}
              <Text style={styles.accent}>Indian music.</Text>
            </Text>
            <Text style={styles.subtitle}>
              Discover music from licensed providers, play eligible tracks, and
              keep your personal listening library together.
            </Text>
          </Animated.View>

          <Animated.View
            entering={FadeInUp.delay(200).duration(500)}
            style={styles.actions}>
            <GradientButton
              label="Get Started Free"
              onPress={() => router.push('/(auth)/signup')}
            />
            <GradientButton
              label="Log In"
              variant="ghost"
              onPress={() => router.push('/(auth)/login')}
            />
          </Animated.View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loader: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Layout.screenPadding,
    paddingVertical: Spacing.xl,
  },
  topBrand: {
    marginTop: Spacing.md,
  },
  bottom: {
    gap: Spacing.xl,
    paddingBottom: Spacing.md,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginBottom: Spacing.md,
  },
  pillDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.full,
    backgroundColor: Colors.accent,
  },
  pillText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.xs,
  },
  headline: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
    marginBottom: Spacing.sm + 4,
  },
  accent: {
    color: Colors.accent,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.md,
    lineHeight: 22,
  },
  actions: {
    gap: Spacing.sm + 4,
  },
});
