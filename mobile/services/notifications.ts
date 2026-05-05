/**
 * services/notifications.ts
 * Notifications in-app via WebSocket (fonctionnel dans Expo Go)
 * Push notifications → nécessite un Development Build (pas Expo Go)
 */

export function configureNotifications() {
  // Pas de configuration nécessaire pour Expo Go
  console.log('[Notifications] Mode Expo Go — push désactivées');
}

export async function registerForPushNotifications(): Promise<string | null> {
  // Push non supportées dans Expo Go SDK 53+
  console.log('[Notifications] Push non disponibles dans Expo Go');
  return null;
}

export async function savePushTokenToServer(token: string): Promise<void> {
  // Rien à faire si pas de token
}

export function setupNotificationListeners(
  onNotification: (notif: any) => void,
  onResponse:     (response: any) => void,
): () => void {
  // Retourne une fonction de nettoyage vide
  return () => {};
}