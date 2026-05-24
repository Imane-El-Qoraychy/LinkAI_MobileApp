/**
 * store/themeStore.ts
 * Thème global — utilise expo-secure-store (déjà installé)
 */
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';

export const COLORS = {
  dark: {
    background:    '#0A0A0F',
    surface:       '#16161E',
    surface2:      '#1A1A2E',
    border:        '#2A2A3A',
    text:          '#FFFFFF',
    textSecondary: '#888888',
    textMuted:     '#555555',
    primary:       '#6C63FF',
    danger:        '#FF4444',
    success:       '#22C55E',
    warning:       '#F59E0B',
  },
  light: {
    background:    '#F8F8FF',
    surface:       '#FFFFFF',
    surface2:      '#F0F0F8',
    border:        '#E0E0EE',
    text:          '#0A0A0F',
    textSecondary: '#555555',
    textMuted:     '#888888',
    primary:       '#6C63FF',
    danger:        '#FF4444',
    success:       '#16A34A',
    warning:       '#D97706',
  },
};

export type Theme = 'dark' | 'light';
export type ThemeColors = typeof COLORS.dark;

interface ThemeState {
  theme:     Theme;
  colors:    ThemeColors;
  isDark:    boolean;
  setTheme:  (t: Theme) => Promise<void>;
  loadTheme: () => Promise<void>;
  toggle:    () => Promise<void>;
}

const THEME_KEY = 'linkai_theme';

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme:  'dark',
  colors: COLORS.dark,
  isDark: true,

  setTheme: async (theme: Theme) => {
    try {
      // SecureStore fonctionne sans rebuild natif
      await SecureStore.setItemAsync(THEME_KEY, theme);
    } catch (e) {
      console.log('[Theme] Save error:', e);
    }
    set({
      theme,
      colors: COLORS[theme],
      isDark: theme === 'dark',
    });
  },

  loadTheme: async () => {
    try {
      const saved = await SecureStore.getItemAsync(THEME_KEY);
      const theme: Theme = saved === 'light' ? 'light' : 'dark';
      set({
        theme,
        colors: COLORS[theme],
        isDark: theme === 'dark',
      });
    } catch (e) {
      console.log('[Theme] Load error:', e);
      set({ theme: 'dark', colors: COLORS.dark, isDark: true });
    }
  },

  toggle: async () => {
    const next = get().isDark ? 'light' : 'dark';
    await get().setTheme(next);
  },
}));