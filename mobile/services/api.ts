/**
 * services/api.ts
 * 
 * Service central pour toutes les requêtes HTTP.
 * Deux responsabilités :
 * 1. Injecter automatiquement le token JWT dans chaque requête
 * 2. Renouveler automatiquement le token si expiré (refresh)
 */
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

// URL du backend — lue depuis .env
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

// Clés de stockage sécurisé sur le téléphone
export const KEYS = {
  ACCESS_TOKEN:  'linkai_access_token',
  REFRESH_TOKEN: 'linkai_refresh_token',
} as const;

// ── Création de l'instance Axios ─────────────────────────────
const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Intercepteur REQUEST ─────────────────────────────────────
// S'exécute AVANT chaque requête
// → lit le token et l'ajoute au header
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Intercepteur RESPONSE ────────────────────────────────────
// S'exécute APRÈS chaque réponse
// → si 401 (token expiré) → essaie de renouveler
api.interceptors.response.use(
  // Réponse OK → retourner directement
  (response) => response,

  // Erreur → analyser
  async (error) => {
    const originalRequest = error.config;

    // Si 401 et pas déjà en train de renouveler
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
        if (!refreshToken) throw new Error('Pas de refresh token');

        // Appeler l'endpoint de renouvellement
        const { data } = await axios.post(`${API_URL}/api/auth/refresh`, {
          refresh_token: refreshToken,
        });

        // Sauvegarder les nouveaux tokens
        await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  data.access_token);
        await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, data.refresh_token);

        // Relancer la requête originale avec le nouveau token
        originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        return api(originalRequest);

      } catch {
        // Refresh échoué → déconnecter l'utilisateur
        await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

export default api;