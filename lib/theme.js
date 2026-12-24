export const THEME_STORAGE_KEY = 'vmeste:themePreference';

export const THEME_OPTIONS = [
  { id: 'system', label: 'Системная', emoji: '📱' },
  { id: 'light', label: 'Светлая', emoji: '☀️' },
  { id: 'dark', label: 'Тёмная', emoji: '🌙' },
];

export const lightColors = {
  background: '#F5F7FB',
  surface: '#FFFFFF',
  surfaceSecondary: '#F8FAFC',
  surfaceMuted: '#F5F7FB',
  text: '#14213D',
  textSecondary: '#5F6F86',
  textMuted: '#5F6F86',
  border: '#E2E8F0',
  accent: '#2563EB',
  onAccent: '#FFFFFF',
  accentSoft: '#EAF0FF',
  tabBar: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  tabActive: '#2563EB',
  tabInactive: '#5F6F86',
  statusBar: 'dark',
  pressed: '#F8FAFC',
  badge: '#DC2626',
  tileBorder: '#6B84B8',
};

// Тёмная тема: чёрный фон, нейтрально-серые карточки и панель вкладок.
export const darkColors = {
  background: '#000000',
  surface: '#1C1C1E',
  surfaceSecondary: '#2C2C2E',
  surfaceMuted: '#2C2C2E',
  text: '#FFFFFF',
  textSecondary: '#A8A8A8',
  textMuted: '#A8A8A8',
  border: '#38383A',
  accent: '#2563EB',
  onAccent: '#FFFFFF',
  accentSoft: '#1E3156',
  tabBar: '#1C1C1E',
  tabBarBorder: '#38383A',
  tabActive: '#93B4FF',
  tabInactive: '#A8A8A8',
  statusBar: 'light',
  pressed: '#2C2C2E',
  badge: '#DC2626',
  tileBorder: '#6E6E73',
};

export function resolveThemeMode(preference, systemScheme) {
  if (preference === 'system') {
    return systemScheme === 'dark' ? 'dark' : 'light';
  }
  return preference;
}

export function getThemeColors(mode) {
  return mode === 'dark' ? darkColors : lightColors;
}
