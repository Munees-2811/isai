import { BrandLogo, GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth } from '@/hooks';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export default function LoginScreen() {
  const { signIn, isSupabaseReady } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }

    setLoading(true);
    let result;
    try {
      result = await signIn(email, password);
    } catch {
      setError('Unable to reach ISAI right now. Check your connection and try again.');
      setLoading(false);
      return;
    }
    setLoading(false);

    if (!result.success) {
      setError(result.error ?? 'Sign in failed.');
      return;
    }
    router.replace('/(tabs)/home');
  };

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backBtn}
            accessibilityLabel="Go back">
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
          </Pressable>

          <View style={styles.header}>
            <BrandLogo size="sm" />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to access your ISAI library and liked tracks.
            </Text>
          </View>

          {!isSupabaseReady ? (
            <View style={styles.notice}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={Colors.accent}
              />
              <Text style={styles.noticeText}>
                Add your Supabase keys in <Text style={styles.code}>.env</Text> to enable sign-in.
              </Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <TextInputField
              label="Email"
              icon="mail-outline"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={email}
              onChangeText={setEmail}
            />
            <TextInputField
              label="Password"
              icon="lock-closed-outline"
              placeholder="Enter your password"
              isPassword
              value={password}
              onChangeText={setPassword}
            />

            <Pressable
              onPress={() => router.push('/(auth)/forgot-password')}
              style={styles.forgotWrap}>
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

            <GradientButton
              label="Log In"
              loading={loading}
              onPress={handleLogin}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>New to ISAI? </Text>
            <Pressable onPress={() => router.replace('/(auth)/signup')}>
              <Text style={styles.footerLink}>Create account</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    paddingHorizontal: Layout.screenPadding,
    paddingBottom: Spacing.xl,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  header: {
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    letterSpacing: -0.5,
    marginTop: Spacing.sm,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.md,
    lineHeight: 22,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
  },
  noticeText: {
    flex: 1,
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
    lineHeight: 18,
  },
  code: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.semibold,
  },
  form: {
    gap: Spacing.md,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
  },
  forgotText: {
    color: Colors.accent,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.sm,
  },
  errorBanner: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    backgroundColor: Colors.errorSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.size.sm,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: Spacing.xxl,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  footerLink: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.sm,
  },
});
