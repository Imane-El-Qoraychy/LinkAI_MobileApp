/**
 * store/authStore.ts
 * 
 * État global de l'authentification.
 * Accessible depuis n'importe quel composant avec useAuthStore()
 */
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import api, { KEYS } from '../services/api';

// ── Types ────────────────────────────────────────────────────
interface User {
  id:              string;
  username:        string;
  display_name:    string;
  email:           string;
  bio:             string;
  avatar_url:      string;
  is_private:      boolean;
  is_online:       boolean;
  followers_count: number;
  following_count: number;
  posts_count:     number;
}

interface AuthState {
  // État
  user:            User | null;
  isAuthenticated: boolean;
  isLoading:       boolean;
  error:           string | null;

  // Actions
  login:      (email: string, password: string) => Promise<void>;
  register:   (data: RegisterData) => Promise<void>;
  logout:     () => Promise<void>;
  loadUser:   () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
  clearError: () => void;
}

interface RegisterData {
  username:     string;
  email:        string;
  password:     string;
  display_name: string;
}

// ── Store ────────────────────────────────────────────────────
export const useAuthStore = create<AuthState>((set, get) => ({
  // État initial
  user:            null,
  isAuthenticated: false,
  isLoading:       true,    // true au démarrage pour vérifier les tokens
  error:           null,

  // ── Login ──────────────────────────────────────────────────
  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Appeler l'API
      const { data } = await api.post('/auth/login', { email, password });

      // 2. Sauvegarder les tokens de façon sécurisée
      await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  data.access_token);
      await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, data.refresh_token);

      // 3. Récupérer le profil
      const userRes = await api.get('/users/me');

      set({
        user:            userRes.data,
        isAuthenticated: true,
        isLoading:       false,
      });
    } catch (err: any) {
      const message = err.response?.data?.detail ?? 'Erreur de connexion.';
      set({ error: message, isLoading: false });
    }
  },

  // ── Register ───────────────────────────────────────────────
  register: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const { data: tokens } = await api.post('/auth/register', data);

      await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  tokens.access_token);
      await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, tokens.refresh_token);

      const userRes = await api.get('/users/me');

      set({
        user:            userRes.data,
        isAuthenticated: true,
        isLoading:       false,
      });
    } catch (err: any) {
      const message = err.response?.data?.detail ?? "Erreur lors de l'inscription.";
      set({ error: message, isLoading: false });
    }
  },

  // ── Logout ─────────────────────────────────────────────────
  logout: async () => {
    try {
      const refreshToken = await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
      if (refreshToken) {
        await api.post('/auth/logout', { refresh_token: refreshToken }).catch(() => {});
      }
    } finally {
      // Toujours nettoyer les tokens même si l'API échoue
      await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
      set({ user: null, isAuthenticated: false });
    }
  },

  // ── Chargement au démarrage ────────────────────────────────
  // Vérifie si l'utilisateur était déjà connecté
  loadUser: async () => {
    set({ isLoading: true });
    try {
      const token = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);

      if (!token) {
        set({ isLoading: false });
        return;
      }

      // Token existe → récupérer le profil
      const { data } = await api.get('/users/me');
      set({ user: data, isAuthenticated: true, isLoading: false });

    } catch {
      // Token invalide → nettoyer
      await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  updateUser: (updates) => {
    const current = get().user;
    if (current) {
      set({ user: { ...current, ...updates } });
    }
  },

  clearError: () => set({ error: null }),
}));