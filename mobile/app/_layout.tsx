/**
 * app/_layout.tsx
 * Layout racine — Auth guard + WebSocket + Notifications
 */
import { useThemeStore } from '../store/themeStore';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { wsService } from '../services/websocket';
import { useNotificationStore } from '../store/notificationStore';
import InAppNotificationBanner from '../components/ui/InAppNotification';
import { useChatStore } from '../store/chatStore';

export default function RootLayout() {
  const { isAuthenticated, isLoading, loadUser } = useAuthStore();
  const {
    showBanner, hideBanner, addNotification,
    fetchUnreadCount,
  } = useNotificationStore();

  const router         = useRouter();
  const prevAuthRef    = useRef<boolean | null>(null);
  const { loadTheme } = useThemeStore();

  useEffect(() => {
    loadTheme();
    loadUser();
  }, []);
  // Chargement initial
  useEffect(() => {
    loadUser();
  }, []);

  // Auth guard + WS
  useEffect(() => {
    if (isLoading) return;

    const wasAuth = prevAuthRef.current;
    prevAuthRef.current = isAuthenticated;

    if (!isAuthenticated) {
      // Déconnexion → fermer WS + aller login
      wsService.disconnect();
      if (wasAuth !== null) {
        // Remplace l'historique pour empêcher le retour
        router.replace('/auth/login');
      }
    } else {
      // Connexion → ouvrir WS + charger badge
      wsService.connect();
      fetchUnreadCount();
      setupWebSocketListeners();
    }
  }, [isAuthenticated, isLoading]);

  const setupWebSocketListeners = () => {
    // ── Nouveau message ──────────────────────────────────
    const unsubMsg = wsService.on('new_message', (data: any) => {
      const msg    = data.message;
      const sender = msg?.sender?.display_name ?? msg?.sender?.username ?? 'Quelqu\'un';
      const text   = msg?.content ?? `[${msg?.msg_type ?? 'media'}]`;

      addNotification({
        id:              `ws_${Date.now()}`,
        sender:          msg.sender,
        notif_type:      msg.msg_type === 'audio' ? 'voice_message'
                       : msg.msg_type === 'image' ? 'image_message'
                       : 'message',
        preview_text:    text,
        is_read:         false,
        conversation_id: msg.conversation_id,
        created_at:      new Date().toISOString(),
      });

      showBanner({
        title:      `💬 ${sender}`,
        body:       text,
        icon:       'chatbubbles',
        navigateTo: `/chat/${msg.conversation_id}`,
        duration:   6000,
      });
    });

    // ── Notification générale ────────────────────────────
    const unsubNotif = wsService.on('notification', (data: any) => {
      const notif  = data.notification;
      const sender = notif?.sender?.display_name ?? 'Quelqu\'un';

      const ICONS: Record<string, string> = {
        like:    'heart',
        comment: 'chatbubble',
        follow:  'person-add',
        mention: 'at',
      };

      addNotification({ ...notif, id: notif._id ?? `ws_${Date.now()}` });

      showBanner({
        title:      sender,
        body:       notif.preview_text ?? 'Nouvelle notification',
        icon:       ICONS[notif.notif_type] ?? 'notifications',
        navigateTo: notif.post_id ? `/post/${notif.post_id}` : null,
       // navigateTo: undefined,
        duration:   5000,
      });
    });

    // ── Appel entrant ────────────────────────────────────
    const unsubCall = wsService.on('incoming_call', (data: any) => {
      const caller   = data.caller?.display_name ?? 'Quelqu\'un';
      const callType = data.call_type === 'video' ? 'vidéo' : 'audio';

      addNotification({
        id:         `ws_call_${Date.now()}`,
        sender:     data.caller,
        notif_type: 'call_incoming',
        preview_text: `${caller} vous appelle`,
        is_read:    false,
        call_id:    data.call_id,
        created_at: new Date().toISOString(),
      });

      showBanner({
        title:      `📞 Appel ${callType} entrant`,
        body:       `${caller} vous appelle — Appuyez pour répondre`,
        icon:       'call',
        duration:   30000,
        navigateTo: `/call/${data.call_type}?callId=${data.call_id}&channel=${data.agora_channel}&token=${data.agora_token}&uid=${data.agora_uid ?? 0}&callType=${data.call_type}`,
      });
    });

    // ── Appel terminé ────────────────────────────────────
    const unsubCallEnd = wsService.on('call_ended', (data: any) => {
      hideBanner();
    });

    const { handleMessageDeleted, handleConvDeleted } = useChatStore.getState();

    const unsubMsgDeleted = wsService.on('message_deleted', (data: any) => {
      handleMessageDeleted(data);
    });

    const unsubConvDeleted = wsService.on('conversation_deleted', (data: any) => {
      handleConvDeleted(data);
    });

    return () => {
      unsubMsg();
      unsubNotif();
      unsubCall();
      unsubCallEnd();
      unsubMsgDeleted();
      unsubConvDeleted();
    };
  };

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index"         />
        <Stack.Screen name="auth"          />
        <Stack.Screen name="tabs"          />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="post"          />
        <Stack.Screen name="profile"       />
        <Stack.Screen name="chat"          />
        <Stack.Screen name="call"          />
        <Stack.Screen name="followers"     />
        <Stack.Screen name="stories" />
        <Stack.Screen name="stories/create" />
        <Stack.Screen name="settings" />
      </Stack>

      {/* Banner global */}
      <InAppNotificationBanner
        onPress={(nav) => {
          if (nav) router.push(nav as any);
        }}
      />
    </>
  );
}