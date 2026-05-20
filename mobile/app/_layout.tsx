import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { useAuthStore } from '../store/authStore';
import { wsService } from '../services/websocket';
import { useNotificationStore } from '../store/notificationStore';
import InAppNotification from '../components/ui/InAppNotification';

export default function RootLayout() {
  const { loadUser, isAuthenticated } = useAuthStore();
  const {
    visible, title, body, icon, navigateTo,
    showNotification, hideNotification,
    incrementMessages, incrementNotifs,
  } = useNotificationStore();

  const router = useRouter();

  useEffect(() => {
    loadUser();
  }, []);

  // WebSocket + notifications
  useEffect(() => {
    if (!isAuthenticated) {
      wsService.disconnect();
      return;
    }

    wsService.connect();

    // TEST IMMÉDIAT
    setTimeout(() => {
      console.log('[TEST] WS connecté ?', wsService.isConnected);
      
      // Écouter TOUT ce qui arrive
      wsService.on('*', (data: any) => {
        console.log('[WS REÇU]', JSON.stringify(data).slice(0, 100));
      });

      // Envoyer un ping pour tester
      const sent = wsService.send({ type: 'ping' });
      console.log('[TEST] Ping envoyé ?', sent);
    }, 2000);

    // Déclencher une notification test après 3 secondes
    setTimeout(() => {
      console.log('[TEST] Affichage notification test...');
      showNotification({
        title: '🧪 Test notification',
        body:  'Si tu vois ceci, ça marche !',
        icon:  'notifications',
        
      });
    }, 3000);

    // const unsubAll = wsService.on('*', (data: any) => {
    //   console.log('[WS]', data.type, JSON.stringify(data).slice(0, 80));
    // });

    // ── Nouveau message ─────────────────────────────────────
    // const unsubMessage = wsService.on('new_message', (data: any) => {
    //   const msg    = data.message;
    //   const sender = msg.sender?.display_name ?? msg.sender?.username ?? 'Quelqu\'un';
    //   const text   = msg.content ?? `[${msg.msg_type}]`;

    //   incrementMessages();
    //   showNotification({
    //     title:      `💬 ${sender}`,
    //     body:       text,
    //     icon:       'chatbubble',
    //     navigateTo: `/chat/${msg.conversation_id}`,
    //   });
    // });

    const unsubMessage = wsService.on('new_message', (data: any) => {
      console.log('[WS] new_message reçu !', JSON.stringify(data).slice(0, 80));
      
      const msg    = data.message;
      const sender = msg?.sender?.display_name ?? msg?.sender?.username ?? 'Quelqu\'un';
      const text   = msg?.content ?? `[${msg?.msg_type}]`;

      console.log('[WS] Affichage notification pour :', sender, text);
      
      showNotification({
        title:      `💬 ${sender}`,
        body:       text,
        icon:       'chatbubble',
        navigateTo: `/chat/${msg?.conversation_id}`,
      });
    });

    const unsubAll = wsService.on('*', (data: any) => {
      console.log('[WS]', data.type, JSON.stringify(data).slice(0, 80));
      console.log('[WS ALL]', data.type);
    }); 

    // ── Notification générale ───────────────────────────────
    const unsubNotif = wsService.on('notification', (data: any) => {
      const notif  = data.notification;
      const sender = notif.sender?.display_name ?? 'Quelqu\'un';
      const icons: Record<string, string> = {
        like:    'heart',
        comment: 'chatbubble',
        follow:  'person-add',
        message: 'chatbubble',
        call:    'call',
      };

      incrementNotifs();
      showNotification({
        title: `${sender}`,
        body:  notif.preview_text ?? 'Nouvelle notification',
        icon:  icons[notif.notif_type] ?? 'notifications',
      });
    });

    // ── Appel entrant ───────────────────────────────────────
    const unsubCall = wsService.on('incoming_call', (data: any) => {
    const caller   = data.caller?.display_name ?? 'Quelqu\'un';
    const callType = data.call_type === 'video' ? 'vidéo' : 'audio';

  showNotification({
    title:      `📞 Appel ${callType}`,
    body:       `${caller} vous appelle`,
    icon:       'call',
    navigateTo: `/call/${data.call_type}?callId=${data.call_id}&channel=${data.agora_channel}&token=${data.agora_token}&uid=${data.agora_uid}&callType=${data.call_type}`,
  });
});

    //--------------------
    const unsubCallEnded = wsService.on('call_ended', (data: any) => {
      console.log('[WS] call_ended reçu :', data.call_id);
      // Naviguer vers l'arrière si on est sur l'écran d'appel
      router.back();
    });

    // ── Message envoyé confirmé ─────────────────────────────
    const unsubSent = wsService.on('message_sent', (data: any) => {
      console.log('[WS] Message livré :', data.status);
    });

    return () => {
      unsubMessage();
      unsubNotif();
      unsubCall();
      unsubSent();
    };
  }, [isAuthenticated]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth"  />
        <Stack.Screen name="tabs"  />
      </Stack>

      {/* Notification in-app visible dans toute l'app */}
      <InAppNotification
        visible={visible}
        title={title}
        body={body}
        icon={icon as any}
        onDismiss={hideNotification}
        onPress={() => {
          if (navigateTo) {
            router.push(navigateTo as any);
          }
        }}
      />
    </>
  );
}