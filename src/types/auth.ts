/**
 * Single-role listener profile.
 * All ISAI users have identical application permissions.
 */
export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  preferredLanguage: string;
  createdAt: string;
}

export interface AuthResult {
  success: boolean;
  error?: string;
  user?: UserProfile;
  message?: string;
}
