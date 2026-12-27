import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  getCurrentUser,
  isSupabaseConfigured,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  supabase,
  updateAccountProfile,
} from '@/services/supabase';
import { AuthResult, UserProfile } from '@/types';

interface AuthContextValue {
  user: UserProfile | null;
  isLoading: boolean;
  isSupabaseReady: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  updateProfile: (input: { displayName: string; avatarUrl: string; preferredLanguage: string }) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        if (isSupabaseConfigured) {
          const current = await getCurrentUser();
          if (mounted) {
            setUser(current);
          }
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    }

    hydrate();

    const authListener = supabase?.auth.onAuthStateChange(
      (_event, session) => {
        if (!mounted) return;
        if (session?.user) {
          const metaName =
            typeof session.user.user_metadata?.display_name === 'string'
              ? session.user.user_metadata.display_name
              : undefined;
          const metaLang =
            typeof session.user.user_metadata?.preferred_language === 'string'
              ? session.user.user_metadata.preferred_language
              : 'Tamil';

          setUser({
            id: session.user.id,
            email: session.user.email ?? '',
            displayName:
              metaName ?? session.user.email?.split('@')[0] ?? 'Listener',
            avatarUrl:
              typeof session.user.user_metadata?.avatar_url === 'string'
                ? session.user.user_metadata.avatar_url
                : undefined,
            preferredLanguage: metaLang,
            createdAt: session.user.created_at ?? new Date().toISOString(),
          });
        } else {
          setUser(null);
        }
      }
    );

    return () => {
      mounted = false;
      authListener?.data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await signInWithEmail(email, password);
    if (result.success && result.user) {
      setUser(result.user);
    }
    return result;
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string) => {
      const result = await signUpWithEmail(email, password, displayName);
      if (result.success && result.user) {
        setUser(result.user);
      }
      return result;
    },
    []
  );

  const signOut = useCallback(async () => {
    await signOutUser();
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (input: {
    displayName: string;
    avatarUrl: string;
    preferredLanguage: string;
  }) => {
    const result = await updateAccountProfile(input);
    if (result.success && result.user) setUser(result.user);
    return result;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isSupabaseReady: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      updateProfile,
    }),
    [user, isLoading, signIn, signUp, signOut, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
