import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export const KEYS = {
  ACCESS_TOKEN:  'linkai_access_token',
  REFRESH_TOKEN: 'linkai_refresh_token',
} as const;

const api = axios.create({
  baseURL: `${API_URL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const refresh = await SecureStore.getItemAsync(KEYS.REFRESH_TOKEN);
        if (!refresh) throw new Error('no refresh');
        const { data } = await axios.post(`${API_URL}/api/auth/refresh`, { refresh_token: refresh });
        await SecureStore.setItemAsync(KEYS.ACCESS_TOKEN,  data.access_token);
        await SecureStore.setItemAsync(KEYS.REFRESH_TOKEN, data.refresh_token);
        original.headers.Authorization = `Bearer ${data.access_token}`;
        return api(original);
      } catch {
        await SecureStore.deleteItemAsync(KEYS.ACCESS_TOKEN);
        await SecureStore.deleteItemAsync(KEYS.REFRESH_TOKEN);
      }
    }
    return Promise.reject(error);
  }
);

export default api;