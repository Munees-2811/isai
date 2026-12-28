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

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {
    setError('');
    if (displayName.trim().length < 2 || displayName.trim().length > 60) {
      setError('Your name must be between 2 and 60 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Your passwords do not match.');
      return;
    }

    setLoading(true);
    let result;
    try {
      result = await signUp(email, password, displayName);
    } catch {
      setError('Unable to reach ISAI right now. Check your connection and try again.');
      setLoading(false);
      return;
    }
    setLoading(false);

    if (!result.success) {
      setError(result.error ?? 'Could not create account.');
      return;
    }
    if (result.user) router.replace('/(tabs)/home');
    else setMessage(result.message ?? 'Check your email to confirm your account.');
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
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>
              One unified listener account with full access to Indian music on
              ISAI.
            </Text>
          </View>

          <View style={styles.form}>
            <TextInputField
              label="Your Name"
              icon="person-outline"
              placeholder="e.g. Karthik Raman"
              autoCapitalize="words"
              value={displayName}
              onChangeText={setDisplayName}
            />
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
              placeholder="Minimum 8 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <TextInputField
              label="Confirm password"
              icon="lock-closed-outline"
              placeholder="Re-enter your password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}
            {message ? <Text style={styles.successBanner}>{message}</Text> : null}

            <GradientButton
              label="Create Account"
              loading={loading}
              onPress={handleSignup}
            />
          </View>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already have an account? </Text>
            <Pressable onPress={() => router.replace('/(auth)/login')}>
              <Text style={styles.footerLink}>Log in</Text>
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
  form: {
    gap: Spacing.md,
  },
  errorBanner: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    backgroundColor: Colors.errorSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.size.sm,
  },
  successBanner: {
    color: Colors.success,
    fontFamily: Typography.font.medium,
    backgroundColor: Colors.successSoft,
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
