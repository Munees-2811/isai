export const Colors = {
  // Core dark surfaces (Obsidian Black)
  background: '#09090B',
  backgroundElevated: '#101014',
  surface: '#14141A',
  surfaceElevated: '#1C1C24',
  surfaceHighlight: '#262632',
  card: '#131319',

  // Brand accents: Royal Purple & Vibrant Green
  purple: '#8B5CF6',
  purpleLight: '#A78BFA',
  purpleDark: '#6D28D9',
  purpleSoft: 'rgba(139, 92, 246, 0.16)',

  green: '#1DB954',
  greenLight: '#22E065',
  greenDark: '#15803D',
  greenSoft: 'rgba(29, 185, 84, 0.16)',

  // Text hierarchy
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textMuted: '#71717A',
  textInverse: '#09090B',

  // Borders & overlays
  border: 'rgba(255, 255, 255, 0.08)',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
  overlay: 'rgba(9, 9, 11, 0.72)',

  // Status
  error: '#EF4444',
  errorSoft: 'rgba(239, 68, 68, 0.15)',
  warning: '#F59E0B',
  success: '#1DB954',
} as const;
