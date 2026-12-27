import { GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth, usePlayer } from '@/hooks';
import { ISAI_LANGUAGES } from '@/services/music';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const LANGUAGES = ISAI_LANGUAGES;

export default function ProfileScreen() {
  const { user, isSupabaseReady, signOut, updateProfile } = useAuth();
  const { likedTrackIds } = usePlayer();
  const [selectedLanguage, setSelectedLanguage] = useState(
    user?.preferredLanguage ?? 'Tamil'
  );
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const initials = (user?.displayName ?? 'I')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const handleSignOut = async () => {
    try {
      await signOut();
      router.replace('/(auth)/login');
    } catch {
      setError('Could not sign out. Please try again.');
    }
  };

  const handleSaveProfile = async () => {
    setError('');
    if (displayName.trim().length < 2 || displayName.trim().length > 60) {
      setError('Your name must be between 2 and 60 characters.');
      return;
    }
    if (avatarUrl.trim() && !/^https:\/\//i.test(avatarUrl.trim())) {
      setError('Profile picture URL must start with https://');
      return;
    }
    setSaving(true);
    try {
      const result = await updateProfile({ displayName, avatarUrl, preferredLanguage: selectedLanguage });
      if (!result.success) setError(result.error ?? 'Could not save your profile.');
      else setEditing(false);
    } catch {
      setError('Unable to reach ISAI right now. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer glowColor="rgba(139, 92, 246, 0.28)">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Profile</Text>

        {/* Listener Identity Card */}
        <View style={styles.profileCard}>
          {user?.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} contentFit="cover" />
          ) : <LinearGradient
            colors={[Colors.purple, Colors.green]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </LinearGradient>}
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.displayName ?? 'ISAI Listener'}</Text>
            <Text style={styles.email}>{user?.email ?? 'listener@isai.music'}</Text>
          </View>
          <Pressable onPress={() => setEditing((value) => !value)} hitSlop={8} style={styles.editButton}>
            <Ionicons name={editing ? 'close' : 'create-outline'} size={21} color={Colors.textPrimary} />
          </Pressable>
        </View>

        {editing ? (
          <View style={styles.editCard}>
            <TextInputField label="Display name" icon="person-outline" value={displayName} onChangeText={setDisplayName} placeholder="Your name" autoCapitalize="words" />
            <TextInputField label="Profile picture URL" icon="image-outline" value={avatarUrl} onChangeText={setAvatarUrl} placeholder="https://..." autoCapitalize="none" autoCorrect={false} keyboardType="url" />
            <Text style={styles.sectionTitle}>Preferred language</Text>
            <View style={styles.chipsWrap}>
              {LANGUAGES.map((lang) => {
                const active = selectedLanguage === lang;
                return <Pressable key={lang} onPress={() => setSelectedLanguage(lang)} style={[styles.chip, active && styles.chipActive]}><Text style={[styles.chipText, active && styles.chipTextActive]}>{lang}</Text></Pressable>;
              })}
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <GradientButton label="Save Profile" variant="green" loading={saving} onPress={handleSaveProfile} />
          </View>
        ) : null}

        {/* Listener Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{likedTrackIds.length}</Text>
            <Text style={styles.statLabel}>Liked Songs</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{selectedLanguage}</Text>
            <Text style={styles.statLabel}>Top Language</Text>
          </View>
        </View>

        {error && !editing ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Backend Status */}
        <View style={styles.statusCard}>
          <Ionicons
            name={isSupabaseReady ? 'cloud-done' : 'cloud-outline'}
            size={20}
            color={isSupabaseReady ? Colors.greenLight : Colors.purpleLight}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.statusTitle}>
              {isSupabaseReady ? 'Supabase Connected' : 'Supabase Not Configured'}
            </Text>
            <Text style={styles.statusSubtitle}>
              {isSupabaseReady
                ? 'Your account syncs securely with Supabase.'
                : 'Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env to enable live sync.'}
            </Text>
          </View>
        </View>

        <GradientButton
          label="Sign Out"
          variant="ghost"
          onPress={handleSignOut}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Layout.miniPlayerHeight + Spacing.xxxl + 18,
    gap: Spacing.xxl,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: Typography.size.display,
    fontWeight: Typography.weight.extrabold,
    letterSpacing: -0.6,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.xl,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.textPrimary,
    fontSize: Typography.size.xxl,
    fontWeight: Typography.weight.extrabold,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
  },
  editButton: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCard: {
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  errorText: { color: Colors.error, fontSize: Typography.size.sm },
  name: {
    color: Colors.textPrimary,
    fontSize: Typography.size.xl,
    fontWeight: Typography.weight.bold,
  },
  email: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  statCard: {
    flex: 1,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  statValue: {
    color: Colors.greenLight,
    fontSize: Typography.size.xl,
    fontWeight: Typography.weight.extrabold,
  },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs + 1,
  },
  section: {
    gap: Spacing.md,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.size.lg,
    fontWeight: Typography.weight.bold,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.purpleSoft,
    borderColor: Colors.purple,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: Typography.size.sm,
    fontWeight: Typography.weight.semibold,
  },
  chipTextActive: {
    color: Colors.textPrimary,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statusTitle: {
    color: Colors.textPrimary,
    fontSize: Typography.size.md,
    fontWeight: Typography.weight.bold,
  },
  statusSubtitle: {
    color: Colors.textSecondary,
    fontSize: Typography.size.xs + 1,
    lineHeight: 18,
    marginTop: 2,
  },
});
