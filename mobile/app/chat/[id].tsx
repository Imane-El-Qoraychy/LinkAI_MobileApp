/**
 * app/chat/[id].tsx
 * Chat avec texte, images et messages vocaux
 */
import { useThemeStore } from '../../store/themeStore';
import { useChatStore } from '../../store/chatStore';
import { useState, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Image, KeyboardAvoidingView, Platform,
  ActivityIndicator, Alert,Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Audio } from 'expo-av';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import api, { KEYS } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { wsService } from '../../services/websocket';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export default function ChatScreen() {
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const { user }   = useAuthStore();
  const { deleteMessage } = useChatStore();
  const router     = useRouter();
  const insets     = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: colors.background },
  header:             { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn:            { padding: 8 },
  userInfo:           { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
  headerAvatar:       { width: 40, height: 40, borderRadius: 20 },
  avatarFallback:     { backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  avatarLetter:       { color: colors.primary, fontWeight: '700', fontSize: 14 },
  headerName:         { fontSize: 15, fontWeight: '700', color: colors.text },
  headerStatus:       { fontSize: 12, color: colors.textMuted },
  callBtns:           { flexDirection: 'row' },
  callBtn:            { padding: 8 },
  messagesList:       { padding: 12, gap: 8, paddingBottom: 20 },
  msgRow:             { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 2 },
  msgRowMine:         { flexDirection: 'row-reverse' },
  msgAvatar:          { width: 28, height: 28, borderRadius: 14 },
  bubble:             { flex: 1, borderRadius: 18, padding: 10, paddingHorizontal: 14 },
  bubbleOther:        { backgroundColor: colors.surface, borderBottomLeftRadius: 4 },
  bubbleMine:         { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleText:         { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },
  bubbleTextMine:     { color: '#FFF' },
  msgImage:           { width: 200, height: 200, borderRadius: 12 },
  audioBtn:           { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  audioWave:          { flexDirection: 'row', alignItems: 'center', gap: 2, width: 60 },
  audioBar:           { width: 3, backgroundColor: colors.primary, borderRadius: 2 },
  audioBarMine:       { backgroundColor: 'rgba(255,255,255,0.7)' },
  audioText:          { fontSize: 12, color: colors.primary },
  audioTextMine:      { color: 'rgba(255,255,255,0.8)' },
  msgMeta:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  msgTime:            { fontSize: 10, color: 'rgba(255,255,255,0.3)' },
  emptyChat:          { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyChatText:      { color: colors.textMuted, fontSize: 15 },
  inputArea:          { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border, gap: 8 },
  attachBtn:          { padding: 10, paddingBottom: 12 },
  input:              { flex: 1, backgroundColor: colors.surface, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: colors.text, maxHeight: 120, borderWidth: 1, borderColor: colors.border },
  sendBtn:            { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled:    { opacity: 0.5 },
  sendBtnRecording:   { backgroundColor: colors.danger },
  recordingArea:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cancelRecBtn:       { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  recordingIndicator: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  recordingDot:       { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  recordingText:      { color: colors.danger, fontWeight: '700', fontSize: 14 },
  recordingHint:      { color: colors.textMuted, fontSize: 11 },
  stopRecBtn:         { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  recordingRow:       { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  recordingInfo:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A0808', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  recDot:             { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.danger },
  recText:            { color: colors.danger, fontWeight: '700', fontSize: 14 },
  previewPlayBtn:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface2, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: colors.border },
  previewDuration:    { color: colors.primary, fontSize: 13, fontWeight: '600' },
  bubbleWrapper:      { flexDirection: 'row', alignItems: 'flex-end', gap: 4, maxWidth: '71%' },
  bubbleWrapperMine:  { flexDirection: 'row-reverse' },
  menuBtn:            { padding: 4, paddingBottom: 8, alignSelf: 'flex-end' },
  missedCallRow:      { alignItems: 'center', marginVertical: 8 },
  missedCallBox:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#3D1515' },
  missedCallText:     { color: '#FF6B6B', fontSize: 13, fontWeight: '600' },
  missedCallTime:     { color: colors.textMuted, fontSize: 11 },
  modalOverlay:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  menuContainer:      { backgroundColor: colors.surface2, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingBottom: 32, borderWidth: 1, borderColor: colors.border },
  menuPreview:        { paddingHorizontal: 20, paddingVertical: 12, marginBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  menuPreviewText:    { color: colors.textSecondary, fontSize: 13, fontStyle: 'italic' },
  menuItem:           { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16 },
  menuItemText:       { fontSize: 16, color: colors.text, fontWeight: '500' },
  menuItemDanger:     { color: colors.danger },
  menuDivider:        { height: 1, backgroundColor: colors.border, marginVertical: 4 },
});
  const [messages,    setMessages]    = useState<any[]>([]);
  const [otherUser,   setOtherUser]   = useState<any>(null);
  const [text,        setText]        = useState('');
  const [isLoading,   setIsLoading]   = useState(true);
  const [isSending,   setIsSending]   = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [sound,       setSound]       = useState<Audio.Sound | null>(null);
  const [playingId,   setPlayingId]   = useState<string | null>(null);
  const [menuVisible,    setMenuVisible]    = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const flatListRef = useRef<FlatList>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);

  const [recordingUri,      setRecordingUri]      = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isPlayingPreview,  setIsPlayingPreview]  = useState(false);
  const previewSound = useRef<Audio.Sound | null>(null);
  const recordingTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadData();

    // Écouter les nouveaux messages WS
    const unsub = wsService.on('new_message', (data: any) => {
      const msg = data.message;
      if (msg.conversation_id === conversationId) {
        setMessages(prev => {
          if (prev.find(m => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        wsService.markAsRead(conversationId);
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    });

    wsService.markAsRead(conversationId);

    return () => {
      unsub();
      sound?.unloadAsync();
    };
  }, [conversationId]);

  const loadData = async () => {
    try {
      const convsRes = await api.get('/messages/conversations');
      const conv = convsRes.data.find((c: any) => c.id === conversationId);
      if (conv) setOtherUser(conv.other_user);

      const msgsRes = await api.get(`/messages/conversations/${conversationId}/messages`);
      setMessages(msgsRes.data);
    } catch {
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLongPress = (item: any) => {
    const isMine = item.sender_id === user?.id || item.sender?.id === user?.id;
    if (!isMine) return;

    Alert.alert(
      'Supprimer le message',
      'Ce message sera supprimé pour tout le monde.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text:    'Supprimer',
          style:   'destructive',
          onPress: async () => {
            try {
              await deleteMessage(conversationId, item.id);
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer ce message.');
            }
          },
        },
      ]
    );
  };

  // ── Envoyer un message texte ──────────────────────────────
  const handleSendText = async () => {
    if (!text.trim() || isSending) return;

    const msgText = text.trim();
    setText('');
    setIsSending(true);

    const tempMsg = {
      id:              `temp_${Date.now()}`,
      conversation_id: conversationId,
      sender:          user,
      sender_id:       user?.id,
      msg_type:        'text',
      content:         msgText,
      status:          'sent',
      created_at:      new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'text', content: msgText }
      );
      setMessages(prev => prev.map(m =>
        m.id === tempMsg.id ? { ...data, sender: user } : m
      ));
    } catch {
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id));
      setText(msgText);
    } finally {
      setIsSending(false);
    }
  };

  const openMessageMenu = (item: any) => {
  setSelectedMessage(item);
  setMenuVisible(true);
};

const closeMenu = () => {
  setMenuVisible(false);
  setSelectedMessage(null);
};

const handleMenuAction = async (action: string) => {
  if (!selectedMessage) return;
  closeMenu();

  switch (action) {
    case 'delete':
      Alert.alert(
        'Supprimer le message',
        'Ce message sera supprimé pour tout le monde.',
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text:    'Supprimer',
            style:   'destructive',
            onPress: async () => {
              try {
                await deleteMessage(conversationId, selectedMessage.id);
              } catch {
                Alert.alert('Erreur', 'Impossible de supprimer ce message.');
              }
            },
          },
        ]
      );
      break;

    case 'copy':
      if (selectedMessage.content) {
        // Copier dans le presse-papier
        const { Clipboard } = require('@react-native-clipboard/clipboard');
        Clipboard.setString(selectedMessage.content);
      }
      break;

    case 'reply':
      // TODO : implémenter les réponses
      setText(`@${selectedMessage.sender?.display_name} `);
      break;

    case 'forward':
      // TODO : transférer le message
      break;
  }
};

  // ── Envoyer une image ──────────────────────────────────────
  const handleSendImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]) return;

    setIsSending(true);
    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const uri      = result.assets[0].uri;
      const filename = uri.split('/').pop() ?? 'image.jpg';

      const formData = new FormData();
      formData.append('file',       { uri, name: filename, type: 'image/jpeg' } as any);
      formData.append('media_type', 'image');

      const { data: uploadData } = await axios.post(
        `${API_URL}/api/messages/upload-media`,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization:  `Bearer ${token}`,
          },
        }
      );

      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'image', media_url: uploadData.media_url }
      );
      setMessages(prev => [...prev, { ...data, sender: user }]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'image.');
    } finally {
      setIsSending(false);
    }
  };

  // ── Enregistrement vocal ──────────────────────────────────
  // const startRecording = async () => {
  //   try {
  //     const perm = await Audio.requestPermissionsAsync();
  //     if (!perm.granted) {
  //       Alert.alert('Permission refusée', 'Active le micro dans les paramètres.');
  //       return;
  //     }

  //     await Audio.setAudioModeAsync({
  //       allowsRecordingIOS:  true,
  //       playsInSilentModeIOS: true,
  //     });

  //     const { recording } = await Audio.Recording.createAsync(
  //       Audio.RecordingOptionsPresets.HIGH_QUALITY
  //     );
  //     recordingRef.current = recording;
  //     setIsRecording(true);
  //   } catch {
  //     Alert.alert('Erreur', 'Impossible de démarrer l\'enregistrement.');
  //   }
  // };

  const startRecording = async () => {
    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) { Alert.alert('Permission refusée'); return; }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS:   true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration(0);
      setRecordingUri(null);

      recordingTimer.current = setInterval(() => {
        setRecordingDuration(d => d + 1);
      }, 1000);
    } catch {
      Alert.alert('Erreur', 'Impossible de démarrer l\'enregistrement.');
    }  
};

  // Arrêter (sans envoyer) → garde l'URI pour écouter
  const stopRecordingPreview = async () => {
    if (recordingTimer.current) clearInterval(recordingTimer.current);
    if (!recordingRef.current) return;
    setIsRecording(false);

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      if (uri) setRecordingUri(uri);
    } catch {}
  };

// Écouter le preview
const playPreview = async () => {
  if (!recordingUri) return;

  if (isPlayingPreview) {
    await previewSound.current?.stopAsync();
    setIsPlayingPreview(false);
    return;
  }

  try {
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    const { sound } = await Audio.Sound.createAsync(
      { uri: recordingUri },
      { shouldPlay: true }
    );
    previewSound.current = sound;
    setIsPlayingPreview(true);

    sound.setOnPlaybackStatusUpdate((status) => {
      if (status.isLoaded && status.didJustFinish) {
        setIsPlayingPreview(false);
      }
    });
  } catch {
    Alert.alert('Erreur', 'Impossible de lire l\'audio.');
  }
};

// Annuler
const cancelRecording = async () => {
  if (recordingTimer.current) clearInterval(recordingTimer.current);
  if (recordingRef.current) {
    try { await recordingRef.current.stopAndUnloadAsync(); } catch {}
    recordingRef.current = null;
  }
  await previewSound.current?.stopAsync();
  previewSound.current = null;
  setIsRecording(false);
  setRecordingUri(null);
  setRecordingDuration(0);
  setIsPlayingPreview(false);
};

// Envoyer l'audio
const sendAudio = async () => {
  if (!recordingUri) return;
  setIsSending(true);

  try {
    const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
    const filename = `voice_${Date.now()}.m4a`;

    const formData = new FormData();
    formData.append('file',       { uri: recordingUri, name: filename, type: 'audio/m4a' } as any);
    formData.append('media_type', 'audio');

    const { data: uploadData } = await axios.post(
      `${API_URL}/api/messages/upload-media`, formData,
      { headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` } }
    );

    const { data } = await api.post(
      `/messages/conversations/${conversationId}/messages`,
      { msg_type: 'audio', media_url: uploadData.media_url }
    );

    setMessages(prev => [...prev, { ...data, sender: user }]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    setRecordingUri(null);
    setRecordingDuration(0);
  } catch {
    Alert.alert('Erreur', 'Impossible d\'envoyer le message vocal.');
  } finally {
    setIsSending(false);
  }
};

  
 
  // Formater durée
  const formatRecDuration = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Lecture audio ─────────────────────────────────────────
  const playAudio = async (msgId: string, url: string) => {
    try {
      if (playingId === msgId) {
        await sound?.stopAsync();
        setPlayingId(null);
        return;
      }

      if (sound) {
        await sound.unloadAsync();
        setSound(null);
      }

      setPlayingId(msgId);
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: url },
        { shouldPlay: true }
      );
      setSound(newSound);

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setPlayingId(null);
        }
      });
    } catch {
      Alert.alert('Erreur', 'Impossible de lire le message vocal.');
      setPlayingId(null);
    }
  };

  // ── Rendu d'un message ─────────────────────────────────────
  // const renderMessage = ({ item }: { item: any }) => {
  //   const isMine = item.sender_id === user?.id || item.sender?.id === user?.id;

  //   // ── Appel manqué ────────────────────────────────────────
  // if (item.msg_type?.includes('missed') && item.msg_type?.includes('call')) {
  //   const isVideo = item.msg_type.includes('video');
  //   return (
  //     <View style={styles.missedCallRow}>
  //       <View style={styles.missedCallBox}>
  //         <Ionicons
  //           name={isVideo ? 'videocam-off' : 'call'}
  //           size={18}
  //           color="#FF4444"
  //         />
  //         <View>
  //           <Text style={styles.missedCallText}>
  //             {isVideo ? '📹 Appel vidéo manqué' : '📞 Appel manqué'}
  //           </Text>
  //           <Text style={styles.missedCallTime}>
  //             {new Date(item.created_at).toLocaleTimeString('fr-FR', {
  //               hour: '2-digit', minute: '2-digit'
  //             })}
  //           </Text>
  //         </View>
  //       </View>
  //     </View>
  //   );
  // }


  //   return (
  //     <View style={[styles.msgRow, isMine && styles.msgRowMine]}>
  //       {!isMine && (
  //         otherUser?.avatar_url ? (
  //           <Image source={{ uri: otherUser.avatar_url }} style={styles.msgAvatar} />
  //         ) : (
  //           <View style={[styles.msgAvatar, styles.avatarFallback]}>
  //             <Text style={styles.avatarLetter}>
  //               {otherUser?.display_name?.[0]?.toUpperCase() ?? '?'}
  //             </Text>
  //           </View>
  //         )
  //       )}
  //   <TouchableOpacity
  //     onLongPress={() => handleLongPress(item)}
  //     delayLongPress={500}
  //   >
  //       <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>

  //         {/* Texte */}
  //         {item.msg_type === 'text' && (
  //           <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
  //             {item.content}
  //           </Text>
  //         )}

  //         {/* Image */}
  //         {item.msg_type === 'image' && item.media_url && (
  //           <Image
  //             source={{ uri: item.media_url }}
  //             style={styles.msgImage}
  //             resizeMode="cover"
  //           />
  //         )}

  //         {/* Audio */}
  //         {item.msg_type === 'audio' && item.media_url && (
  //           <TouchableOpacity
  //             style={styles.audioBtn}
  //             onPress={() => playAudio(item.id, item.media_url)}
  //           >
  //             <Ionicons
  //               name={playingId === item.id ? 'stop-circle' : 'play-circle'}
  //               size={32}
  //               color={isMine ? '#FFF' : '#6C63FF'}
  //             />
  //             <View style={styles.audioWave}>
  //               {[...Array(8)].map((_, i) => (
  //                 <View
  //                   key={i}
  //                   style={[
  //                     styles.audioBar,
  //                     { height: 8 + Math.random() * 16 },
  //                     isMine && styles.audioBarMine,
  //                   ]}
  //                 />
  //               ))}
  //             </View>
  //             <Text style={[styles.audioText, isMine && styles.audioTextMine]}>
  //               {playingId === item.id ? 'Stop' : 'Écouter'}
  //             </Text>
  //           </TouchableOpacity>
  //         )}

  //         {/* Heure */}
  //         <View style={styles.msgMeta}>
  //           <Text style={styles.msgTime}>
  //             {new Date(item.created_at).toLocaleTimeString('fr-FR', {
  //               hour: '2-digit', minute: '2-digit'
  //             })}
  //           </Text>
  //           {isMine && (
  //             <Ionicons
  //               name={item.status === 'read' ? 'checkmark-done' : 'checkmark'}
  //               size={12}
  //               color={item.status === 'read' ? '#A78BFA' : 'rgba(255,255,255,0.4)'}
  //             />
  //           )}
  //         </View>
  //       </View>
  //   </TouchableOpacity>
  //     </View>
  //   );
  // };

  const renderMessage = ({ item }: { item: any }) => {
  const isMine = item.sender_id === user?.id || item.sender?.id === user?.id;

  // ── Appel manqué ────────────────────────────────────────
  if (item.msg_type?.includes('missed') && item.msg_type?.includes('call')) {
    const isVideo = item.msg_type.includes('video');
    return (
      <View style={styles.missedCallRow}>
        <View style={styles.missedCallBox}>
          <Ionicons
            name={isVideo ? 'videocam-off' : 'call'}
            size={16}
            color="#FF4444"
          />
          <Text style={styles.missedCallText}>
            {isVideo ? '📹 Appel vidéo manqué' : '📞 Appel manqué'}
          </Text>
          <Text style={styles.missedCallTime}>
            {new Date(item.created_at).toLocaleTimeString('fr-FR', {
              hour: '2-digit', minute: '2-digit'
            })}
          </Text>
        </View>
      </View>
    );
  }

  // ── Message normal ───────────────────────────────────────
  return (
    <View style={[styles.msgRow, isMine && styles.msgRowMine]}>
      {/* Avatar côté gauche */}
      {!isMine && (
        otherUser?.avatar_url ? (
          <Image source={{ uri: otherUser.avatar_url }} style={styles.msgAvatar} />
        ) : (
          <View style={[styles.msgAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>
              {otherUser?.display_name?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
        )
      )}

      {/* Bubble + bouton 3 points */}
      <View style={[styles.bubbleWrapper, isMine && styles.bubbleWrapperMine]}>

        {/* Bouton 3 points — côté gauche si moi, droite si autre */}
        {isMine && (
          <TouchableOpacity
            style={styles.menuBtn}
            onPress={() => openMessageMenu(item)}
          >
            <Ionicons name="ellipsis-vertical" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* Bubble message */}
        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>

          {/* Texte */}
          {item.msg_type === 'text' && (
            <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
              {item.content}
            </Text>
          )}

          {/* Image */}
          {item.msg_type === 'image' && item.media_url && (
            <Image
              source={{ uri: item.media_url }}
              style={styles.msgImage}
              resizeMode="cover"
            />
          )}

          {/* Audio */}
          {item.msg_type === 'audio' && item.media_url && (
            <TouchableOpacity
              style={styles.audioBtn}
              onPress={() => playAudio(item.id, item.media_url)}
            >
              <Ionicons
                name={playingId === item.id ? 'stop-circle' : 'play-circle'}
                size={32}
                color={isMine ? '#FFF' : '#6C63FF'}
              />
              <View style={styles.audioWave}>
                {[4, 8, 12, 6, 10, 8, 14, 6].map((h, i) => (
                  <View
                    key={i}
                    style={[
                      styles.audioBar,
                      { height: h },
                      isMine && styles.audioBarMine,
                    ]}
                  />
                ))}
              </View>
              <Text style={[styles.audioText, isMine && styles.audioTextMine]}>
                {playingId === item.id ? 'Stop' : 'Écouter'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Meta heure + statut */}
          <View style={styles.msgMeta}>
            <Text style={styles.msgTime}>
              {new Date(item.created_at).toLocaleTimeString('fr-FR', {
                hour: '2-digit', minute: '2-digit'
              })}
            </Text>
            {isMine && (
              <Ionicons
                name={item.status === 'read' ? 'checkmark-done' : 'checkmark'}
                size={12}
                color={item.status === 'read' ? '#A78BFA' : 'rgba(255,255,255,0.4)'}
              />
            )}
          </View>
        </View>

        {/* 3 points côté droit pour les messages reçus */}
        {!isMine && (
          <TouchableOpacity
            style={styles.menuBtn}
            onPress={() => openMessageMenu(item)}
          >
            <Ionicons name="ellipsis-vertical" size={16} color={colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.userInfo}
          onPress={() => otherUser && router.push(`/profile/${otherUser.id}` as any)}
        >
          {otherUser?.avatar_url ? (
            <Image source={{ uri: otherUser.avatar_url }} style={styles.headerAvatar} />
          ) : (
            <View style={[styles.headerAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {otherUser?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View>
            <Text style={styles.headerName}>{otherUser?.display_name ?? '...'}</Text>
            <Text style={styles.headerStatus}>
              {otherUser?.is_online ? '🟢 En ligne' : 'Hors ligne'}
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.callBtns}>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => {
              if (otherUser?.id) {
                router.push(`/call/audio?userId=${otherUser.id}&callType=audio` as any);
              }
            }}
          >
            <Ionicons name="call-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => {
              if (otherUser?.id) {
                router.push(`/call/video?userId=${otherUser.id}&callType=video` as any);
              }
            }}
          >
            <Ionicons name="videocam-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Messages */}
      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ flex: 1 }} />
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: false })
          }
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>
                Dis bonjour à {otherUser?.display_name ?? 'cette personne'} ! 👋
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Zone de saisie */}
      <View style={[styles.inputArea, { paddingBottom: insets.bottom + 8 }]}>

        {/* Bouton image */}
        {/* <TouchableOpacity style={styles.attachBtn} onPress={handleSendImage}>
          <Ionicons name="image-outline" size={24} color="#555" />
        </TouchableOpacity> */}

        {/* Champ texte */}
        {/* <TextInput
          style={styles.input}
          placeholder={isRecording ? '🔴 Enregistrement...' : 'Message...'}
          placeholderTextColor={isRecording ? '#FF4444' : '#555'}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={1000}
          editable={!isRecording}
        /> */}

        {/* Bouton envoyer ou micro */}
        {/* {text.trim() ? (
          <TouchableOpacity
            style={[styles.sendBtn, isSending && styles.sendBtnDisabled]}
            onPress={handleSendText}
            disabled={isSending}
          >
            {isSending
              ? <ActivityIndicator size="small" color="#FFF" />
              : <Ionicons name="send" size={20} color="#FFF" />
            }
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.sendBtn, isRecording && styles.sendBtnRecording]}
            onPressIn={startRecording}
            onPressOut={stopRecording}
          >
            <Ionicons
              name={isRecording ? 'stop' : 'mic'}
              size={20}
              color="#FFF"
            />
          </TouchableOpacity>
        )} */}

  {isRecording ? (
    // ── En cours d'enregistrement ──────────────────────
    <View style={styles.recordingRow}>
      <TouchableOpacity onPress={cancelRecording}>
        <Ionicons name="trash-outline" size={22} color="#FF4444" />
      </TouchableOpacity>
      <View style={styles.recordingInfo}>
        <View style={styles.recDot} />
        <Text style={styles.recText}>{formatRecDuration(recordingDuration)}</Text>
      </View>
      <TouchableOpacity style={styles.sendBtn} onPress={stopRecordingPreview}>
        <Ionicons name="stop" size={20} color="#FFF" />
      </TouchableOpacity>
    </View>

  ) : recordingUri ? (
    // ── Preview avant envoi ────────────────────────────
    <View style={styles.recordingRow}>
      <TouchableOpacity onPress={cancelRecording}>
        <Ionicons name="trash-outline" size={22} color="#FF4444" />
      </TouchableOpacity>

      <TouchableOpacity style={styles.previewPlayBtn} onPress={playPreview}>
        <Ionicons
          name={isPlayingPreview ? 'pause-circle' : 'play-circle'}
          size={32}
          color="#6C63FF"
        />
        <Text style={styles.previewDuration}>
          {formatRecDuration(recordingDuration)}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.sendBtn}
        onPress={sendAudio}
        disabled={isSending}
      >
        {isSending
          ? <ActivityIndicator size="small" color="#FFF" />
          : <Ionicons name="send" size={20} color="#FFF" />
        }
      </TouchableOpacity>
    </View>

  ) : (
    // ── Mode normal ────────────────────────────────────
    <>
      <TouchableOpacity style={styles.attachBtn} onPress={handleSendImage}>
        <Ionicons name="image-outline" size={24} color={colors.textMuted} />
      </TouchableOpacity>

      <TextInput
        style={styles.input}
        placeholder="Message..."
        placeholderTextColor={colors.textMuted}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={1000}
      />

      {text.trim() ? (
        <TouchableOpacity
          style={[styles.sendBtn, isSending && styles.sendBtnDisabled]}
          onPress={handleSendText}
          disabled={isSending}
        >
          {isSending
            ? <ActivityIndicator size="small" color="#FFF" />
            : <Ionicons name="send" size={20} color="#FFF" />
          }
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={styles.sendBtn}
          onPressIn={startRecording}
        >
          <Ionicons name="mic" size={20} color="#FFF" />
        </TouchableOpacity>
      )}
    </>
  )}
</View>
{/* ── Menu 3 points style Instagram ── */}
<Modal
  visible={menuVisible}
  transparent
  animationType="fade"
  onRequestClose={closeMenu}
>
  <TouchableOpacity
    style={styles.modalOverlay}
    activeOpacity={1}
    onPress={closeMenu}
  >
    <View style={styles.menuContainer}>

      {/* Aperçu du message */}
      {selectedMessage?.content && (
        <View style={styles.menuPreview}>
          <Text style={styles.menuPreviewText} numberOfLines={2}>
            {selectedMessage.content}
          </Text>
        </View>
      )}

      {/* Options */}
      {selectedMessage?.msg_type === 'text' && (
        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => handleMenuAction('copy')}
        >
          <Ionicons name="copy-outline" size={20} color="#FFF" />
          <Text style={styles.menuItemText}>Copier</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={styles.menuItem}
        onPress={() => handleMenuAction('reply')}
      >
        <Ionicons name="arrow-undo-outline" size={20} color="#FFF" />
        <Text style={styles.menuItemText}>Répondre</Text>
      </TouchableOpacity>

      {/* Supprimer — seulement si c'est mon message */}
      {(selectedMessage?.sender_id === user?.id ||
        selectedMessage?.sender?.id === user?.id) && (
        <>
          <View style={styles.menuDivider} />
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => handleMenuAction('delete')}
          >
            <Ionicons name="trash-outline" size={20} color="#FF4444" />
            <Text style={[styles.menuItemText, styles.menuItemDanger]}>
              Supprimer
            </Text>
          </TouchableOpacity>
        </>
      )}

      {/* Annuler */}
      <View style={styles.menuDivider} />
      <TouchableOpacity style={styles.menuItem} onPress={closeMenu}>
        <Ionicons name="close-outline" size={20} color={colors.textSecondary} />
        <Text style={[styles.menuItemText, { color: '#888' }]}>Annuler</Text>
      </TouchableOpacity>

    </View>
  </TouchableOpacity>
</Modal>

    </KeyboardAvoidingView>
  );
}

// const styles = StyleSheet.create({
//   container:         { flex: 1, backgroundColor: '#0A0A0F' },
//   header:            { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#16161E' },
//   backBtn:           { padding: 8 },
//   userInfo:          { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
//   headerAvatar:      { width: 40, height: 40, borderRadius: 20 },
//   avatarFallback:    { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
//   avatarLetter:      { color: '#6C63FF', fontWeight: '700', fontSize: 14 },
//   headerName:        { fontSize: 15, fontWeight: '700', color: '#FFF' },
//   headerStatus:      { fontSize: 12, color: '#555' },
//   callBtns:          { flexDirection: 'row' },
//   callBtn:           { padding: 8 },
//   messagesList:      { padding: 12, gap: 8, paddingBottom: 20 },
//   msgRow:            { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 2 },
//   msgRowMine:        { flexDirection: 'row-reverse' },
//   msgAvatar:         { width: 28, height: 28, borderRadius: 14 },
//   bubble:            { flex: 1, borderRadius: 18, padding: 10, paddingHorizontal: 14 },
//   bubbleOther:       { backgroundColor: '#16161E', borderBottomLeftRadius: 4 },
//   bubbleMine:        { backgroundColor: '#6C63FF', borderBottomRightRadius: 4 },
//   bubbleText:        { fontSize: 15, color: '#CCC', lineHeight: 22 },
//   bubbleTextMine:    { color: '#FFF' },
//   msgImage:          { width: 200, height: 200, borderRadius: 12 },
//   audioBtn:          { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
//   audioWave:         { flexDirection: 'row', alignItems: 'center', gap: 2, width: 60 },
//   audioBar:          { width: 3, backgroundColor: '#6C63FF', borderRadius: 2 },
//   audioBarMine:      { backgroundColor: 'rgba(255,255,255,0.7)' },
//   audioText:         { fontSize: 12, color: '#6C63FF' },
//   audioTextMine:     { color: 'rgba(255,255,255,0.8)' },
//   msgMeta:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
//   msgTime:           { fontSize: 10, color: 'rgba(255,255,255,0.3)' },
//   emptyChat:         { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
//   emptyChatText:     { color: '#555', fontSize: 15 },
//   inputArea:         { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#16161E', gap: 8 },
//   attachBtn:         { padding: 10, paddingBottom: 12 },
//   input:             { flex: 1, backgroundColor: '#16161E', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#FFF', maxHeight: 120, borderWidth: 1, borderColor: '#2A2A3A' },
//   sendBtn:           { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
//   sendBtnDisabled:   { opacity: 0.5 },
//   sendBtnRecording:  { backgroundColor: '#FF4444' },
//   recordingArea:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
//   cancelRecBtn:       { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
//   recordingIndicator: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A0A0A', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
//   recordingDot:       { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF4444' },
//   recordingText:      { color: '#FF4444', fontWeight: '700', fontSize: 14 },
//   recordingHint:      { color: '#555', fontSize: 11 },
//   stopRecBtn:         { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
//   recordingRow:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
//   recordingInfo:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A0808', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
//   recDot:           { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF4444' },
//   recText:          { color: '#FF4444', fontWeight: '700', fontSize: 14 },
//   previewPlayBtn:   { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0D0D1A', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: '#2A2A3A' },
//   previewDuration:  { color: '#6C63FF', fontSize: 13, fontWeight: '600' },
//   // missedCallRow:  { alignItems: 'center', marginVertical: 8 },
//   // missedCallBox:  { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A0A0A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: '#3D1515' },
//   // missedCallText: { color: '#FF6B6B', fontSize: 14, fontWeight: '600' },
//   // missedCallTime: { color: '#555', fontSize: 11, marginTop: 2 },
//   // Wrapper bubble
// bubbleWrapper:      {
//   flexDirection: 'row',
//   alignItems:    'flex-end',
//   gap:           4,
//   maxWidth:      '71%',
// },
// bubbleWrapperMine:  {
//   flexDirection: 'row-reverse',
// },
// menuBtn:            {
//   padding:        4,
//   paddingBottom:  8,
//   alignSelf:      'flex-end',
// },

// // Appel manqué
// missedCallRow:      {
//   alignItems:   'center',
//   marginVertical: 8,
// },
// missedCallBox:      {
//   flexDirection: 'row',
//   alignItems:    'center',
//   gap:           6,
//   backgroundColor: '#1A0A0A',
//   borderRadius:  12,
//   paddingHorizontal: 14,
//   paddingVertical:   8,
//   borderWidth:   1,
//   borderColor:   '#3D1515',
// },
// missedCallText:     {
//   color:       '#FF6B6B',
//   fontSize:    13,
//   fontWeight:  '600',
// },
// missedCallTime:     {
//   color:    '#555',
//   fontSize: 11,
// },

// // Modal menu
// modalOverlay:       {
//   flex:            1,
//   backgroundColor: 'rgba(0,0,0,0.6)',
//   justifyContent:  'flex-end',
// },
// menuContainer:      {
//   backgroundColor: '#1A1A2E',
//   borderTopLeftRadius:  20,
//   borderTopRightRadius: 20,
//   paddingTop:      8,
//   paddingBottom:   32,
//   borderWidth:     1,
//   borderColor:     '#2A2A3A',
// },
// menuPreview:        {
//   paddingHorizontal: 20,
//   paddingVertical:   12,
//   marginBottom:      4,
//   borderBottomWidth: 1,
//   borderBottomColor: '#2A2A3A',
// },
// menuPreviewText:    {
//   color:    '#888',
//   fontSize: 13,
//   fontStyle: 'italic',
// },
// menuItem:           {
//   flexDirection:  'row',
//   alignItems:     'center',
//   gap:            14,
//   paddingHorizontal: 20,
//   paddingVertical:   16,
// },
// menuItemText:       {
//   fontSize:   16,
//   color:      '#FFF',
//   fontWeight: '500',
// },
// menuItemDanger:     {
//   color: '#FF4444',
// },
// menuDivider:        {
//   height:          1,
//   backgroundColor: '#2A2A3A',
//   marginVertical:  4,
// },
// });