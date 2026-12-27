import { AuthResult, UserProfile } from '@/types';
import { isSupabaseConfigured, supabase } from './client';

function mapSupabaseUser(user: {
  id: string;
  email?: string;
  created_at?: string;
  user_metadata?: Record<string, unknown>;
}): UserProfile {
  const metaName =
    typeof user.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : undefined;
  const metaLang =
    typeof user.user_metadata?.preferred_language === 'string'
      ? user.user_metadata.preferred_language
      : 'Tamil';

  return {
    id: user.id,
    email: user.email ?? '',
    displayName: metaName ?? user.email?.split('@')[0] ?? 'Listener',
    avatarUrl:
      typeof user.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url
        : undefined,
    preferredLanguage: metaLang,
    createdAt: user.created_at ?? new Date().toISOString(),
  };
}

export async function getCurrentUser(): Promise<UserProfile | null> {
  if (!supabase) return null;
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  if (error || !session?.user) return null;
  return mapSupabaseUser(session.user);
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      error:
        'Supabase is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env to sign in.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return {
      success: false,
      error: error?.message ?? 'Unable to sign in. Please try again.',
    };
  }

  return {
    success: true,
    user: mapSupabaseUser(data.user),
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string
): Promise<AuthResult> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      error:
        'Supabase is not configured yet. Add your project credentials in .env to create an account.',
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      data: {
        display_name: displayName.trim(),
        preferred_language: 'Tamil',
      },
    },
  });

  if (error || !data.user) {
    return {
      success: false,
      error: error?.message ?? 'Unable to create your account.',
    };
  }

  return {
    success: true,
    ...(data.session ? { user: mapSupabaseUser(data.user) } : {}),
    ...(!data.session
      ? { message: 'Check your email to confirm your account, then log in.' }
      : {}),
  };
}

export async function requestPasswordReset(
  email: string
): Promise<{ success: boolean; error?: string }> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      success: false,
      error:
        'Supabase is not configured yet. Add your project credentials in .env to send password reset emails.',
    };
  }

  const { error } = await supabase.auth.resetPasswordForEmail(
    email.trim().toLowerCase(),
    { redirectTo: 'isai://reset-password' }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  return { success: true };
}

export async function updateAccountProfile(input: {
  displayName: string;
  avatarUrl: string;
  preferredLanguage: string;
}): Promise<AuthResult> {
  if (!supabase) return { success: false, error: 'Supabase is not configured.' };
  const { data, error } = await supabase.auth.updateUser({
    data: {
      display_name: input.displayName.trim(),
      avatar_url: input.avatarUrl.trim() || null,
      preferred_language: input.preferredLanguage.trim(),
    },
  });
  if (error || !data.user) {
    return { success: false, error: error?.message ?? 'Could not update your profile.' };
  }
  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      display_name: input.displayName.trim(),
      avatar_url: input.avatarUrl.trim() || null,
      preferred_language: input.preferredLanguage.trim(),
    })
    .eq('id', data.user.id);
  if (profileError && profileError.code !== 'PGRST205' && profileError.code !== '42P01') {
    return { success: false, error: profileError.message };
  }
  return { success: true, user: mapSupabaseUser(data.user) };
}

export async function updateAccountPassword(password: string): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.auth.updateUser({ password });
  return error ? { success: false, error: error.message } : { success: true };
}

export async function completeAuthRedirect(url: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const parsed = new URL(url);
    const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ''));
    const accessToken = parsed.searchParams.get('access_token') ?? fragment.get('access_token');
    const refreshToken = parsed.searchParams.get('refresh_token') ?? fragment.get('refresh_token');
    if (!accessToken || !refreshToken) return false;
    const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    return !error;
  } catch {
    return false;
  }
}

export async function signOutUser(): Promise<void> {
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
}
