/**
 * services/notifications.ts
 * Gestion des notifications push via Expo
 */
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import api from './api';


export function configureNotifications() {
  /**
   * Configure l'affichage des notifications.
   * Appelé une seule fois au démarrage dans _layout.tsx
   */
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList:   true, 
      //shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge:  true,
    }),
  });
}


export async function registerForPushNotifications(): Promise<string | null> {
  /**
   * Demande la permission et retourne le token push.
   */
  if (!Device.isDevice) {
    console.log('[FCM] Émulateur — push non disponible');
    return null;
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    console.log('[FCM] Permission refusée');
    return null;
  }

  try {
    const tokenData = await Notifications.getExpoPushTokenAsync();
    const token = tokenData.data;
    console.log('[FCM] Token :', token);

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name:             'LinkAI',
        importance:       Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor:       '#6C63FF',
        sound:            'default',
      });
    }

    return token;
  } catch (e) {
    console.log('[FCM] Erreur token :', e);
    return null;
  }
}


export async function savePushTokenToServer(token: string): Promise<void> {
  /**
   * Envoie le token au backend pour le sauvegarder.
   */
  try {
    await api.put('/users/me/fcm-token', { fcm_token: token });
    console.log('[FCM] Token sauvegardé');
  } catch (e) {
    console.log('[FCM] Erreur sauvegarde :', e);
  }
}


export function setupNotificationListeners(
  onNotification: (notif: Notifications.Notification) => void,
  onResponse:     (response: Notifications.NotificationResponse) => void,
): () => void {
  /**
   * Écoute les notifications reçues et les taps.
   * Retourne une fonction de nettoyage.
   */
  const sub1 = Notifications.addNotificationReceivedListener(onNotification);
  const sub2 = Notifications.addNotificationResponseReceivedListener(onResponse);

  // return () => {
  //   Notifications.removeNotificationSubscription(sub1);
  //   Notifications.removeNotificationSubscription(sub2);
  // };
  return () => {
  sub1.remove();  // ← remplace Notifications.removeNotificationSubscription(sub1)
  sub2.remove();  // ← remplace Notifications.removeNotificationSubscription(sub2)
};
}