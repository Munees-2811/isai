import { BrandLogo, GradientButton } from '@/components/common';
import { Colors, Radius, Spacing, Typography } from '@/constants';
import { useAuth } from '@/hooks';
import { LinearGradient } from 'expo-linear-gradient';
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
        <ActivityIndicator size="large" color={Colors.purpleLight} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[
          'rgba(60, 35, 105, 0.58)',
          'rgba(20, 18, 30, 0.92)',
          Colors.background,
        ]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe}>
        <Animated.View
          entering={FadeInDown.duration(650)}
          style={styles.topBrand}>
          <BrandLogo size="md" showTagline />
        </Animated.View>

        <View style={styles.bottom}>
          <Animated.View entering={FadeInUp.delay(120).duration(650)}>
            <View style={styles.pill}>
              <View style={styles.pillDot} />
              <Text style={styles.pillText}>Tamil • Hindi • Carnatic • Indie</Text>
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
            entering={FadeInUp.delay(240).duration(650)}
            style={styles.actions}>
            <GradientButton
              label="Get Started Free"
              variant="brand"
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
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.xl,
  },
  topBrand: {
    marginTop: Spacing.md,
  },
  bottom: {
    gap: Spacing.xxl,
    paddingBottom: Spacing.md,
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.purpleSoft,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.full,
    marginBottom: Spacing.lg,
  },
  pillDot: {
    width: 7,
    height: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.greenLight,
  },
  pillText: {
    color: Colors.textPrimary,
    fontSize: Typography.size.xs,
    fontWeight: Typography.weight.semibold,
    letterSpacing: 0.4,
  },
  headline: {
    color: Colors.textPrimary,
    fontSize: 38,
    fontWeight: Typography.weight.extrabold,
    lineHeight: 44,
    letterSpacing: -1,
    marginBottom: Spacing.md,
  },
  accent: {
    color: Colors.greenLight,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.size.md,
    lineHeight: 22,
  },
  actions: {
    gap: Spacing.md,
  },
});
