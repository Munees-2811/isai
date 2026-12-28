import { GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth } from '@/hooks';
import { supabase, updateAccountPassword } from '@/services/supabase';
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

export default function ResetPasswordScreen() {
  const { user } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUpdate = async () => {
    setError('');
    setMessage('');
    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Your passwords do not match.');
      return;
    }
    if (!user || !supabase) {
      setError('This reset link is invalid or expired. Request a new link.');
      return;
    }
    setLoading(true);
    try {
      const result = await updateAccountPassword(password);
      if (!result.success) {
        setError(result.error ?? 'Could not update your password.');
      } else {
        setMessage('Password updated. You can now sign in with your new password.');
        await supabase.auth.signOut();
      }
    } catch {
      setError('Unable to reach ISAI right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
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
            onPress={() => router.replace('/(auth)/login')}
            hitSlop={10}
            style={styles.backBtn}
            accessibilityLabel="Go back">
            <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.title}>Choose a new password</Text>
          <Text style={styles.subtitle}>
            Use at least 8 characters to secure your account.
          </Text>
          <View style={styles.form}>
            <TextInputField
              label="New password"
              icon="lock-closed-outline"
              placeholder="At least 8 characters"
              isPassword
              value={password}
              onChangeText={setPassword}
            />
            <TextInputField
              label="Confirm new password"
              icon="lock-closed-outline"
              placeholder="Re-enter your password"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}
            {message ? <Text style={styles.successBanner}>{message}</Text> : null}
            <GradientButton
              label="Update Password"
              loading={loading}
              onPress={handleUpdate}
            />
            {message ? (
              <GradientButton
                label="Go to Login"
                variant="ghost"
                onPress={() => router.replace('/(auth)/login')}
              />
            ) : null}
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
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    letterSpacing: -0.5,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.md,
    lineHeight: 22,
    marginBottom: Spacing.xl,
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
});
