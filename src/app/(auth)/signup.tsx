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
    <ScreenContainer glowColor="rgba(29, 185, 84, 0.2)" edges={['top', 'bottom']}>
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
              placeholder="Minimum 6 characters"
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
              variant="brand"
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
  form: {
    gap: Spacing.lg,
  },
  errorBanner: {
    color: Colors.error,
    backgroundColor: Colors.errorSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    fontSize: Typography.size.sm,
  },
  successBanner: {
    color: Colors.greenLight,
    backgroundColor: Colors.greenSoft,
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
