import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { wsService } from '../services/websocket';
import {
  configureNotifications,
  registerForPushNotifications,
  savePushTokenToServer,
  setupNotificationListeners,
} from '../services/notifications';

// Configurer les notifications au chargement du module
configureNotifications();

export default function RootLayout() {
  const { loadUser, isAuthenticated } = useAuthStore();

  useEffect(() => {
    loadUser();
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      wsService.connect();
      initNotifications();
    } else {
      wsService.disconnect();
    }
  }, [isAuthenticated]);

  const initNotifications = async () => {
    const token = await registerForPushNotifications();
    if (token) {
      await savePushTokenToServer(token);
    }

    const cleanup = setupNotificationListeners(
      (notif) => {
        console.log('[FCM] Notification reçue :', notif.request.content.title);
      },
      (response) => {
        const data = response.notification.request.content.data;
        console.log('[FCM] Tap notification :', data);
      }
    );

    return cleanup;
  };

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth"  />
      <Stack.Screen name="tabs"  />
    </Stack>
  );
}