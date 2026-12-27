import { BrandLogo, GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Radius, Spacing, Typography } from '@/constants';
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
    <ScreenContainer glowColor="rgba(139, 92, 246, 0.28)" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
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
                name="information-circle"
                size={18}
                color={Colors.purpleLight}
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
              variant="green"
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
    paddingHorizontal: Spacing.xxl,
    paddingBottom: Spacing.xxl,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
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
    fontSize: Typography.size.display,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: -0.6,
    marginTop: Spacing.md,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.size.md,
    lineHeight: 22,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.purpleSoft,
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.xl,
  },
  noticeText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: Typography.size.xs + 1,
    lineHeight: 18,
  },
  code: {
    color: Colors.textPrimary,
    fontWeight: Typography.weight.bold,
  },
  form: {
    gap: Spacing.lg,
  },
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -Spacing.xs,
  },
  forgotText: {
    color: Colors.purpleLight,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
  errorBanner: {
    color: Colors.error,
    backgroundColor: Colors.errorSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.size.sm,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: Spacing.xxxl,
    flexDirection: 'row',
    justifyContent: 'center',
  },
  footerText: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm + 1,
  },
  footerLink: {
    color: Colors.greenLight,
    fontSize: Typography.size.sm + 1,
    fontWeight: Typography.weight.bold,
  },
});
