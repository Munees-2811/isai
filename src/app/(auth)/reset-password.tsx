import { GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Radius, Spacing, Typography } from '@/constants';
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
    <ScreenContainer glowColor="rgba(139, 92, 246, 0.24)" edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.replace('/(auth)/login')} hitSlop={10} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color={Colors.textPrimary} />
          </Pressable>
          <Text style={styles.title}>Choose a new password</Text>
          <Text style={styles.subtitle}>Use at least 8 characters to secure your account.</Text>
          <View style={styles.form}>
            <TextInputField label="New password" icon="lock-closed-outline" placeholder="At least 8 characters" isPassword value={password} onChangeText={setPassword} />
            <TextInputField label="Confirm new password" icon="lock-closed-outline" placeholder="Re-enter your password" isPassword value={confirmPassword} onChangeText={setConfirmPassword} />
            {error ? <Text style={styles.errorBanner}>{error}</Text> : null}
            {message ? <Text style={styles.successBanner}>{message}</Text> : null}
            <GradientButton label="Update Password" variant="purple" loading={loading} onPress={handleUpdate} />
            {message ? <GradientButton label="Go to Login" variant="ghost" onPress={() => router.replace('/(auth)/login')} /> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: Spacing.xxl, paddingBottom: Spacing.xxl },
  backBtn: { width: 40, height: 40, borderRadius: Radius.full, backgroundColor: Colors.surfaceElevated, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.sm, marginBottom: Spacing.xl },
  title: { color: Colors.textPrimary, fontSize: Typography.size.display, fontWeight: Typography.weight.extrabold, letterSpacing: -0.6, marginBottom: Spacing.sm },
  subtitle: { color: Colors.textSecondary, fontSize: Typography.size.md, lineHeight: 22, marginBottom: Spacing.xxl },
  form: { gap: Spacing.lg },
  errorBanner: { color: Colors.error, backgroundColor: Colors.errorSoft, borderRadius: Radius.md, padding: Spacing.md, fontSize: Typography.size.sm },
  successBanner: { color: Colors.greenLight, backgroundColor: Colors.greenSoft, borderRadius: Radius.md, padding: Spacing.md, fontSize: Typography.size.sm },
});
