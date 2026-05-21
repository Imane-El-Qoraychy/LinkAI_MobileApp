import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import api, { KEYS } from '../services/api';

interface User {
  id: string; username: string; display_name: string;
  email: string; bio: string; avatar_url: string;
  is_private: boolean; is_online: boolean;
  followers_count: number; following_count: number; posts_count: number;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login:      (email: string, password: string) => Promise<void>;
  register:   (data: any) => Promise<void>;
  logout:     () => Promise<void>;
  loadUser:   () => Promise<void>;
  updateUser: (u: Partial<User>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null, isAuthenticated: false, isLoading: true, error: null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  data.access_token);
      await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, data.refresh_token);
      const { data: user } = await api.get('/users/me');
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (err: any) {
      set({ error: err.response?.data?.detail ?? 'Erreur de connexion.', isLoading: false });
    }
  },

  register: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const { data: tokens } = await api.post('/auth/register', data);
      await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  tokens.access_token);
      await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, tokens.refresh_token);
      const { data: user } = await api.get('/users/me');
      set({ user, isAuthenticated: true, isLoading: false });
    } catch (err: any) {
      set({ error: err.response?.data?.detail ?? "Erreur d'inscription.", isLoading: false });
    }
  },

  logout: async () => {
    try {
      const refreshToken = await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
      if (refreshToken) {
        // Appel backend pour révoquer le token
        await api.post('/auth/logout', { refresh_token: refreshToken }).catch(() => {});
      }
    } finally {
      // Nettoyer les tokens
      await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);

      // Vider l'état auth UNIQUEMENT (pas l'user en base)
      set({ user: null, isAuthenticated: false, error: null });

      // Le _layout.tsx détecte isAuthenticated = false
      // et redirige automatiquement vers /auth/login
    }
  },
  loadUser: async () => {
    set({ isLoading: true });
    try {
      const token = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      if (!token) { set({ isLoading: false }); return; }
      const { data } = await api.get('/users/me');
      set({ user: data, isAuthenticated: true, isLoading: false });
    } catch {
      await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
      await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  updateUser: (updates) => {
    const u = get().user;
    if (u) set({ user: { ...u, ...updates } });
  },

  clearError: () => set({ error: null }),
}));