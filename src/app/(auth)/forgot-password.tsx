import { GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Radius, Spacing, Typography } from '@/constants';
import { requestPasswordReset } from '@/services/supabase';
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

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleReset = async () => {
    setError('');
    setMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }

    setLoading(true);
    let result;
    try {
      result = await requestPasswordReset(email);
    } catch {
      setError('Unable to reach ISAI right now. Check your connection and try again.');
      setLoading(false);
      return;
    }
    setLoading(false);

    if (!result.success) {
      setError(result.error ?? 'Could not send reset email.');
      return;
    }

    setMessage('Reset instructions sent! Check your inbox.');
  };

  return (
    <ScreenContainer glowColor="rgba(139, 92, 246, 0.24)" edges={['top', 'bottom']}>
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

          <Text style={styles.title}>Reset password</Text>
          <Text style={styles.subtitle}>
            Enter your email address and we will send a recovery link to your
            inbox.
          </Text>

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

            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}
            {message ? <Text style={styles.successBanner}>{message}</Text> : null}

            <GradientButton
              label="Send Reset Link"
              variant="purple"
              loading={loading}
              onPress={handleReset}
            />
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
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.display,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: -0.6,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.size.md,
    lineHeight: 22,
    marginBottom: Spacing.xxl,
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
});
