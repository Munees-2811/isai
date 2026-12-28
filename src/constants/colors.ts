export const Colors = {
  // Core cinematic dark surfaces
  background: '#101114',
  secondaryBackground: '#15171C',
  backgroundElevated: '#15171C',
  card: '#191B21',
  surface: '#191B21',
  surfaceElevated: '#22252D',
  surfaceHighlight: '#2B2F39',

  // Primary lime green accent (use sparingly for important interactive elements)
  accent: '#B7F36B',
  accentSoft: 'rgba(183, 243, 107, 0.14)',
  accentBorder: 'rgba(183, 243, 107, 0.34)',

  // Legacy aliases mapped cleanly to the unified dark + lime design system
  green: '#B7F36B',
  greenLight: '#B7F36B',
  greenDark: '#9AD44E',
  greenSoft: 'rgba(183, 243, 107, 0.14)',

  purple: '#22252D',
  purpleLight: '#B7F36B',
  purpleDark: '#191B21',
  purpleSoft: 'rgba(183, 243, 107, 0.12)',

  // Text hierarchy
  textPrimary: '#FFFFFF',
  textSecondary: '#A1A3AD',
  textMuted: '#686B75',
  textInverse: '#101114',

  // Borders & overlays
  border: '#292C34',
  borderStrong: '#343842',
  overlay: 'rgba(16, 17, 20, 0.78)',

  // Semantic status
  error: '#FF6B6B',
  errorSoft: 'rgba(255, 107, 107, 0.14)',
  warning: '#F4C56A',
  success: '#80D98A',
  successSoft: 'rgba(128, 217, 138, 0.14)',
} as const;
