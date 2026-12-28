import { GradientButton, TextInputField } from '@/components/common';
import { ScreenContainer } from '@/components/layout';
import { Colors, Layout, Radius, Spacing, Typography } from '@/constants';
import { useAuth, usePlayer } from '@/hooks';
import { ISAI_LANGUAGES } from '@/services/music';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const LANGUAGES = ISAI_LANGUAGES;

export default function ProfileScreen() {
  const { user, isSupabaseReady, signOut, updateProfile } = useAuth();
  const { likedTrackIds, queue } = usePlayer();
  const [selectedLanguage, setSelectedLanguage] = useState(
    user?.preferredLanguage ?? 'Tamil'
  );
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl ?? '');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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
    setSuccessMsg('');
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
      const result = await updateProfile({
        displayName,
        avatarUrl,
        preferredLanguage: selectedLanguage,
      });
      if (!result.success) {
        setError(result.error ?? 'Could not save your profile.');
      } else {
        setEditing(false);
        setSuccessMsg('Profile updated.');
      }
    } catch {
      setError(
        'Unable to reach ISAI right now. Check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}>
        <Text style={styles.title}>Profile</Text>

        {/* Listener Identity Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            {user?.avatarUrl ? (
              <Image
                source={{ uri: user.avatarUrl }}
                style={styles.avatarImg}
                contentFit="cover"
              />
            ) : (
              <Text style={styles.avatarText}>{initials}</Text>
            )}
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.name} numberOfLines={1}>
              {user?.displayName ?? 'ISAI Listener'}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email ?? 'listener@isai.music'}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              setSuccessMsg('');
              setError('');
              setEditing((value) => !value);
            }}
            hitSlop={8}
            style={styles.editButton}
            accessibilityLabel={editing ? 'Cancel edit' : 'Edit profile'}>
            <Ionicons
              name={editing ? 'close' : 'create-outline'}
              size={20}
              color={Colors.textPrimary}
            />
          </Pressable>
        </View>

        {editing ? (
          <View style={styles.editCard}>
            <TextInputField
              label="Display name"
              icon="person-outline"
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Your name"
              autoCapitalize="words"
            />
            <TextInputField
              label="Profile picture URL"
              icon="image-outline"
              value={avatarUrl}
              onChangeText={setAvatarUrl}
              placeholder="https://..."
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <View style={styles.langBlock}>
              <Text style={styles.subLabel}>Preferred language</Text>
              <View style={styles.chipsWrap}>
                {LANGUAGES.map((lang) => {
                  const active = selectedLanguage === lang;
                  return (
                    <Pressable
                      key={lang}
                      onPress={() => setSelectedLanguage(lang)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {lang}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <GradientButton
              label="Save Profile"
              loading={saving}
              onPress={handleSaveProfile}
            />
          </View>
        ) : null}

        {successMsg ? (
          <Text style={styles.successText}>{successMsg}</Text>
        ) : null}
        {error && !editing ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        {/* Listening Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{likedTrackIds.length}</Text>
            <Text style={styles.statLabel}>Liked Songs</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{queue.length}</Text>
            <Text style={styles.statLabel}>In Queue</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue} numberOfLines={1}>
              {selectedLanguage}
            </Text>
            <Text style={styles.statLabel}>Language</Text>
          </View>
        </View>

        {/* Account Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account Settings</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon="person-outline"
              label="Edit profile"
              value={user?.displayName ?? 'Listener'}
              onPress={() => setEditing(true)}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon="language-outline"
              label="Preferred language"
              value={selectedLanguage}
              onPress={() => setEditing(true)}
            />
            <View style={styles.divider} />
            <SettingsRow
              icon={isSupabaseReady ? 'cloud-done-outline' : 'cloud-offline-outline'}
              label="Cloud sync"
              value={isSupabaseReady ? 'Connected' : 'Offline'}
              valueColor={isSupabaseReady ? Colors.success : Colors.textMuted}
            />
          </View>
        </View>

        {/* Theme Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Appearance</Text>
          <View style={styles.settingsCard}>
            <SettingsRow
              icon="moon-outline"
              label="Theme"
              value="Cinematic Dark"
              valueColor={Colors.accent}
            />
          </View>
        </View>

        {/* Logout */}
        <GradientButton
          label="Sign Out"
          variant="ghost"
          onPress={handleSignOut}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  valueColor = Colors.textSecondary,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  valueColor?: string;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.settingsRow}>
      <Ionicons name={icon} size={20} color={Colors.textSecondary} />
      <Text style={styles.settingsLabel}>{label}</Text>
      <Text style={[styles.settingsValue, { color: valueColor }]} numberOfLines={1}>
        {value}
      </Text>
      {onPress ? (
        <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
      ) : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [pressed && { opacity: 0.7 }]}>
        {content}
      </Pressable>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: Layout.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Layout.miniPlayerHeight + Spacing.xxl + 28,
    gap: Spacing.xl,
  },
  title: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.display,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarText: {
    color: Colors.accent,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xl,
  },
  profileInfo: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  name: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.lg,
  },
  email: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.sm,
  },
  editButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCard: {
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  langBlock: {
    gap: Spacing.sm,
  },
  subLabel: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.semibold,
    fontSize: Typography.size.xs,
  },
  chipTextActive: {
    color: Colors.textInverse,
  },
  errorText: {
    color: Colors.error,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
  },
  successText: {
    color: Colors.success,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm + 4,
  },
  statCard: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 4,
  },
  statValue: {
    color: Colors.accent,
    fontFamily: Typography.font.extrabold,
    fontSize: Typography.size.lg,
  },
  statLabel: {
    color: Colors.textSecondary,
    fontFamily: Typography.font.regular,
    fontSize: Typography.size.xs,
  },
  section: {
    gap: Spacing.sm + 4,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontFamily: Typography.font.bold,
    fontSize: Typography.size.xl,
  },
  settingsCard: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  settingsRow: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm + 4,
  },
  settingsLabel: {
    flex: 1,
    color: Colors.textPrimary,
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.md,
  },
  settingsValue: {
    fontFamily: Typography.font.medium,
    fontSize: Typography.size.sm,
    maxWidth: 130,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.border,
    marginLeft: Spacing.md + 32,
  },
});
