/**
 * app/chat/[id].tsx — Version finale corrigée
 * - useKeyboardOffset (clavier ne cache plus le texte)
 * - Réactions sur messages
 * - Répondre à un message
 * - Menu 3 points
 * - Messages vocaux avec preview
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator, Alert,
  Modal, Keyboard,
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
import { useChatStore } from '../../store/chatStore';
import { useKeyboardOffset } from '../../hooks/useKeyboardOffset';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';
const MESSAGE_REACTIONS = ['❤️', '😂', '😮', '👍', '👎', '🔥'];

export default function ChatScreen() {
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const { user }           = useAuthStore();
  const { deleteMessage }  = useChatStore();
  const router             = useRouter();
  const insets             = useSafeAreaInsets();
  const keyboardOffset     = useKeyboardOffset();

  const [messages,      setMessages]      = useState<any[]>([]);
  const [otherUser,     setOtherUser]     = useState<any>(null);
  const [text,          setText]          = useState('');
  const [isLoading,     setIsLoading]     = useState(true);
  const [isSending,     setIsSending]     = useState(false);
  const [isRecording,   setIsRecording]   = useState(false);
  const [recordingUri,  setRecordingUri]  = useState<string | null>(null);
  const [recordingDur,  setRecordingDur]  = useState(0);
  const [isPlayingPrev, setIsPlayingPrev] = useState(false);
  const [playingMsgId,  setPlayingMsgId]  = useState<string | null>(null);
  const [otherTyping,   setOtherTyping]   = useState(false);
  const [menuMsg,       setMenuMsg]       = useState<any>(null);
  const [replyTo,       setReplyTo]       = useState<any>(null);

  const flatListRef   = useRef<FlatList>(null);
  const recordingRef  = useRef<Audio.Recording | null>(null);
  const previewSound  = useRef<Audio.Sound | null>(null);
  const playingSound  = useRef<Audio.Sound | null>(null);
  const recTimer      = useRef<ReturnType<typeof setInterval> | null>(null);
  const typingTimer   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef      = useRef<TextInput>(null);
  const isTypingRef   = useRef(false);

  // ── Chargement ────────────────────────────────────────────
  useEffect(() => {
    loadData();

    const unsubMsg = wsService.on('new_message', (data: any) => {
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

    const unsubDel = wsService.on('message_deleted', (data: any) => {
      if (data.conversation_id === conversationId) {
        setMessages(prev => prev.filter(m => m.id !== data.message_id));
      }
    });

    const unsubReaction = wsService.on('message_reaction', (data: any) => {
      setMessages(prev => prev.map(m =>
        m.id === data.message_id
          ? { ...m, reactions: data.reactions }
          : m
      ));
    });

    const unsubTyping = wsService.on('typing', (data: any) => {
      if (data.conversation_id === conversationId) {
        setOtherTyping(data.is_typing);
      }
    });

    wsService.markAsRead(conversationId);

    return () => {
      unsubMsg();
      unsubDel();
      unsubReaction();
      unsubTyping();
      previewSound.current?.unloadAsync();
      playingSound.current?.unloadAsync();
      if (recTimer.current) clearInterval(recTimer.current);
      if (typingTimer.current) clearTimeout(typingTimer.current);
    };
  }, [conversationId]);

  const loadData = async () => {
    try {
      const [convsRes, msgsRes] = await Promise.all([
        api.get('/messages/conversations'),
        api.get(`/messages/conversations/${conversationId}/messages`),
      ]);
      const conv = convsRes.data.find((c: any) => c.id === conversationId);
      if (conv) setOtherUser(conv.other_user);
      setMessages(msgsRes.data);
    } catch {
      setMessages([]);
    } finally {
      setIsLoading(false);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 300);
    }
  };

  // ── Typing ────────────────────────────────────────────────
  const handleTextChange = (val: string) => {
    setText(val);
    if (!isTypingRef.current && val.length > 0) {
      isTypingRef.current = true;
      wsService.sendTyping(conversationId, otherUser?.id ?? '', true);
    }
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      isTypingRef.current = false;
      wsService.sendTyping(conversationId, otherUser?.id ?? '', false);
    }, 1500);
  };

  // ── Envoyer texte ─────────────────────────────────────────
  const handleSendText = async () => {
    if (!text.trim() || isSending) return;
    const content = text.trim();
    setText('');
    const savedReply = replyTo;
    setReplyTo(null);
    setIsSending(true);

    const tempId  = `temp_${Date.now()}`;
    const tempMsg = {
      id:              tempId,
      conversation_id: conversationId,
      sender:          user,
      sender_id:       user?.id,
      msg_type:        'text',
      content,
      reply_to:        savedReply,
      reactions:       {},
      status:          'sent',
      created_at:      new Date().toISOString(),
    };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'text', content, reply_to_id: savedReply?.id ?? null }
      );
      setMessages(prev =>
        prev.map(m => m.id === tempId ? { ...data, sender: user, reactions: {} } : m)
      );
    } catch {
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setText(content);
    } finally {
      setIsSending(false);
    }
  };

  // ── Envoyer image ─────────────────────────────────────────
  const handleSendImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality:    0.7,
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

      const { data: upload } = await axios.post(
        `${API_URL}/api/messages/upload-media`, formData,
        { headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` } }
      );
      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'image', media_url: upload.media_url }
      );
      setMessages(prev => [...prev, { ...data, sender: user, reactions: {} }]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'image.');
    } finally {
      setIsSending(false);
    }
  };

  // ── Enregistrement vocal ──────────────────────────────────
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
      setRecordingDur(0);
      recTimer.current = setInterval(() =>
        setRecordingDur(d => d + 1), 1000
      );
    } catch {
      Alert.alert('Erreur', 'Impossible de démarrer l\'enregistrement.');
    }
  };

  const stopRecordingPreview = async () => {
    if (recTimer.current) clearInterval(recTimer.current);
    if (!recordingRef.current) return;
    setIsRecording(false);
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      if (uri) setRecordingUri(uri);
    } catch {}
  };

  const playPreview = async () => {
    if (!recordingUri) return;
    if (isPlayingPrev) {
      await previewSound.current?.stopAsync();
      setIsPlayingPrev(false);
      return;
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const { sound } = await Audio.Sound.createAsync(
        { uri: recordingUri }, { shouldPlay: true }
      );
      previewSound.current = sound;
      setIsPlayingPrev(true);
      sound.setOnPlaybackStatusUpdate(s => {
        if (s.isLoaded && s.didJustFinish) setIsPlayingPrev(false);
      });
    } catch {}
  };

  const cancelRecording = async () => {
    if (recTimer.current) clearInterval(recTimer.current);
    if (recordingRef.current) {
      try { await recordingRef.current.stopAndUnloadAsync(); } catch {}
      recordingRef.current = null;
    }
    await previewSound.current?.stopAsync();
    previewSound.current = null;
    setIsRecording(false);
    setRecordingUri(null);
    setRecordingDur(0);
    setIsPlayingPrev(false);
  };

  const sendAudio = async () => {
    if (!recordingUri) return;
    setIsSending(true);
    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const filename = `voice_${Date.now()}.m4a`;
      const formData = new FormData();
      formData.append('file',       { uri: recordingUri, name: filename, type: 'audio/m4a' } as any);
      formData.append('media_type', 'audio');
      const { data: upload } = await axios.post(
        `${API_URL}/api/messages/upload-media`, formData,
        { headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` } }
      );
      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'audio', media_url: upload.media_url }
      );
      setMessages(prev => [...prev, { ...data, sender: user, reactions: {} }]);
      setRecordingUri(null);
      setRecordingDur(0);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      Alert.alert('Erreur', 'Impossible d\'envoyer le vocal.');
    } finally {
      setIsSending(false);
    }
  };

  // ── Lecture audio ─────────────────────────────────────────
  const playAudio = async (msgId: string, url: string) => {
    if (playingMsgId === msgId) {
      await playingSound.current?.stopAsync();
      setPlayingMsgId(null);
      return;
    }
    if (playingSound.current) {
      await playingSound.current.unloadAsync();
      setPlayingMsgId(null);
    }
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const { sound } = await Audio.Sound.createAsync(
        { uri: url }, { shouldPlay: true }
      );
      playingSound.current = sound;
      setPlayingMsgId(msgId);
      sound.setOnPlaybackStatusUpdate(s => {
        if (s.isLoaded && s.didJustFinish) setPlayingMsgId(null);
      });
    } catch {
      Alert.alert('Erreur', 'Impossible de lire le vocal.');
    }
  };

  // ── Réaction ──────────────────────────────────────────────
  const handleReaction = async (emoji: string) => {
    if (!menuMsg) return;
    const msgId = menuMsg.id;
    setMenuMsg(null);
    try {
      const { data } = await api.post(
        `/messages/messages/${msgId}/react`,
        { emoji }
      );
      setMessages(prev => prev.map(m =>
        m.id === msgId ? { ...m, reactions: data.reactions } : m
      ));
    } catch {}
  };

  // ── Supprimer ─────────────────────────────────────────────
  const handleDeleteMsg = () => {
    if (!menuMsg) return;
    const msg = menuMsg;
    setMenuMsg(null);
    Alert.alert(
      'Supprimer',
      'Supprimer ce message pour tout le monde ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text:    'Supprimer',
          style:   'destructive',
          onPress: async () => {
            try {
              await deleteMessage(conversationId, msg.id);
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer.');
            }
          },
        },
      ]
    );
  };

  const formatDur = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  // ── Rendu message ─────────────────────────────────────────
  const renderMessage = ({ item }: { item: any }) => {
    const isMine = item.sender_id === user?.id || item.sender?.id === user?.id;

    // Appel manqué
    if (item.msg_type?.includes('missed') && item.msg_type?.includes('call')) {
      const isVideo = item.msg_type.includes('video');
      return (
        <View style={styles.missedCallRow}>
          <View style={styles.missedCallBox}>
            <Ionicons name={isVideo ? 'videocam-off' : 'call'} size={16} color="#FF4444" />
            <Text style={styles.missedCallText}>
              {isVideo ? '📹 Appel vidéo manqué' : '📞 Appel manqué'}
            </Text>
            <Text style={styles.missedCallTime}>
              {new Date(item.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        </View>
      );
    }

    // Réponse story
    if (item.msg_type === 'story_reply') {
      return (
        <View style={[styles.msgRow, isMine && styles.msgRowMine]}>
          <View style={[styles.bubbleWrapper, isMine && styles.bubbleWrapperMine]}>
            <View style={[styles.bubble, { flex: 1 }, isMine ? styles.bubbleMine : styles.bubbleOther]}>
              <View style={styles.storyReplyPreview}>
                {item.story_url && (
                  <Image source={{ uri: item.story_url }} style={styles.storyReplyThumb} />
                )}
                <Text style={styles.storyReplyLabel}>Story</Text>
              </View>
              <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
                {item.content}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    // Réactions groupées
    const reactionGroups = item.reactions
      ? Object.values(item.reactions as Record<string, string>).reduce(
          (acc: Record<string, number>, emoji: string) => {
            acc[emoji] = (acc[emoji] ?? 0) + 1;
            return acc;
          }, {}
        )
      : {};
    const hasReactions = Object.keys(reactionGroups).length > 0;

    return (
      <View style={[styles.msgRow, isMine && styles.msgRowMine]}>
        {/* Avatar */}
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

        <View style={[styles.bubbleWrapper, isMine && styles.bubbleWrapperMine]}>
          {/* Bouton menu — côté gauche si moi */}
          {isMine && (
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => setMenuMsg(item)}
            >
              <Ionicons name="ellipsis-vertical" size={14} color="#555" />
            </TouchableOpacity>
          )}

          {/* Bubble */}
          <TouchableOpacity
            onLongPress={() => setMenuMsg(item)}
            delayLongPress={400}
            activeOpacity={0.95}
            style={{ maxWidth: '100%' }}
          >
            <View style={[
              styles.bubble,
              { flex: 1 },
              isMine ? styles.bubbleMine : styles.bubbleOther,
            ]}>
              {/* Reply preview */}
              {item.reply_to && (
                <View style={styles.replyPreview}>
                  <View style={styles.replyBar} />
                  <Text style={styles.replyPreviewText} numberOfLines={1}>
                    {item.reply_to.content ?? '[média]'}
                  </Text>
                </View>
              )}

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
                    name={playingMsgId === item.id ? 'stop-circle' : 'play-circle'}
                    size={30}
                    color={isMine ? '#FFF' : '#6C63FF'}
                  />
                  <View style={styles.audioWave}>
                    {[6, 10, 14, 8, 12, 10, 16, 8].map((h, i) => (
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
                  <Text style={[styles.audioLabel, isMine && { color: 'rgba(255,255,255,0.8)' }]}>
                    {playingMsgId === item.id ? 'Stop' : 'Écouter'}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Heure + statut */}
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

            {/* Réactions */}
            {hasReactions && (
              <View style={[
                styles.reactionsDisplay,
                isMine ? { alignSelf: 'flex-end', marginRight: 4 } : { alignSelf: 'flex-start', marginLeft: 4 },
              ]}>
                {Object.entries(reactionGroups).map(([emoji, count]) => (
                  <Text key={emoji} style={styles.reactionDisplayText}>
                    {emoji}{(count as number) > 1 ? ` ${count}` : ''}
                  </Text>
                ))}
              </View>
            )}
          </TouchableOpacity>

          {/* Bouton menu — côté droit si autre */}
          {!isMine && (
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={() => setMenuMsg(item)}
            >
              <Ionicons name="ellipsis-vertical" size={14} color="#555" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color="#FFF" />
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
              {otherTyping
                ? '✏️ en train d\'écrire...'
                : otherUser?.is_online ? '🟢 En ligne' : 'Hors ligne'
              }
            </Text>
          </View>
        </TouchableOpacity>

        <View style={styles.callBtns}>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => otherUser?.id && router.push(
              `/call/audio?userId=${otherUser.id}&callType=audio` as any
            )}
          >
            <Ionicons name="call-outline" size={22} color="#6C63FF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => otherUser?.id && router.push(
              `/call/video?userId=${otherUser.id}&callType=video` as any
            )}
          >
            <Ionicons name="videocam-outline" size={22} color="#6C63FF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Liste messages ── */}
      {isLoading ? (
        <ActivityIndicator color="#6C63FF" style={{ flex: 1 }} />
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
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>
                Dis bonjour à {otherUser?.display_name ?? 'cette personne'} ! 👋
              </Text>
            </View>
          }
        />
      )}

      {/* ── Reply preview bar ── */}
      {replyTo && (
        <View style={styles.replyToBar}>
          <View style={styles.replyToContent}>
            <Text style={styles.replyToLabel}>Répondre à</Text>
            <Text style={styles.replyToText} numberOfLines={1}>
              {replyTo.content ?? '[média]'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setReplyTo(null)}>
            <Ionicons name="close" size={18} color="#555" />
          </TouchableOpacity>
        </View>
      )}

      {/* ── Zone de saisie — monte avec le clavier ── */}
      <View style={[
        styles.inputArea,
        {
          marginBottom: keyboardOffset,
          paddingBottom: keyboardOffset > 0 ? 60 : Math.max(insets.bottom, 8),
        }
      ]}>
        {isRecording ? (
          <View style={styles.recordingRow}>
            <TouchableOpacity onPress={cancelRecording}>
              <Ionicons name="trash-outline" size={22} color="#FF4444" />
            </TouchableOpacity>
            <View style={styles.recordingInfo}>
              <View style={styles.recDot} />
              <Text style={styles.recText}>{formatDur(recordingDur)}</Text>
              <Text style={styles.recHint}>Relâche pour prévisualiser</Text>
            </View>
            <TouchableOpacity style={styles.sendBtn} onPress={stopRecordingPreview}>
              <Ionicons name="stop" size={20} color="#FFF" />
            </TouchableOpacity>
          </View>

        ) : recordingUri ? (
          <View style={styles.recordingRow}>
            <TouchableOpacity onPress={cancelRecording}>
              <Ionicons name="trash-outline" size={22} color="#FF4444" />
            </TouchableOpacity>
            <TouchableOpacity style={styles.previewAudioBtn} onPress={playPreview}>
              <Ionicons
                name={isPlayingPrev ? 'pause-circle' : 'play-circle'}
                size={32}
                color="#6C63FF"
              />
              <Text style={styles.previewAudioDur}>{formatDur(recordingDur)}</Text>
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
          <>
            <TouchableOpacity style={styles.attachBtn} onPress={handleSendImage}>
              <Ionicons name="image-outline" size={24} color="#555" />
            </TouchableOpacity>

            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder="Message..."
              placeholderTextColor="#555"
              value={text}
              onChangeText={handleTextChange}
              multiline
              maxLength={1000}
            />

            {text.trim() ? (
              <TouchableOpacity
                style={[styles.sendBtn, isSending && { opacity: 0.5 }]}
                onPress={handleSendText}
                disabled={isSending}
              >
                {isSending
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <Ionicons name="send" size={20} color="#FFF" />
                }
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={styles.sendBtn} onPressIn={startRecording}>
                <Ionicons name="mic" size={20} color="#FFF" />
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {/* ── Modal menu message ── */}
      <Modal
        visible={!!menuMsg}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuMsg(null)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuMsg(null)}
        >
          <View style={styles.menuSheet}>
            <View style={styles.menuHandle} />

            {/* Preview */}
            {menuMsg?.content && (
              <View style={styles.menuPreview}>
                <Text style={styles.menuPreviewText} numberOfLines={2}>
                  {menuMsg.content}
                </Text>
              </View>
            )}

            {/* Réactions */}
            <View style={styles.reactionsRow}>
              {MESSAGE_REACTIONS.map(emoji => (
                <TouchableOpacity
                  key={emoji}
                  style={[
                    styles.reactionItem,
                    menuMsg?.reactions?.[user?.id ?? ''] === emoji && styles.reactionItemActive,
                  ]}
                  onPress={() => handleReaction(emoji)}
                >
                  <Text style={{ fontSize: 26 }}>{emoji}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.menuDivider} />

            {/* Répondre */}
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setReplyTo(menuMsg);
                setMenuMsg(null);
                setTimeout(() => inputRef.current?.focus(), 100);
              }}
            >
              <Ionicons name="arrow-undo-outline" size={20} color="#FFF" />
              <Text style={styles.menuItemText}>Répondre</Text>
            </TouchableOpacity>

            {/* Copier */}
            {menuMsg?.msg_type === 'text' && menuMsg?.content && (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => setMenuMsg(null)}
              >
                <Ionicons name="copy-outline" size={20} color="#FFF" />
                <Text style={styles.menuItemText}>Copier</Text>
              </TouchableOpacity>
            )}

            {/* Supprimer — seulement si mon message */}
            {(menuMsg?.sender_id === user?.id ||
              menuMsg?.sender?.id === user?.id) && (
              <>
                <View style={styles.menuDivider} />
                <TouchableOpacity style={styles.menuItem} onPress={handleDeleteMsg}>
                  <Ionicons name="trash-outline" size={20} color="#FF4444" />
                  <Text style={[styles.menuItemText, { color: '#FF4444' }]}>
                    Supprimer
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.menuDivider} />
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => setMenuMsg(null)}
            >
              <Ionicons name="close-outline" size={20} color="#888" />
              <Text style={[styles.menuItemText, { color: '#888' }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#0A0A0F' },
  header:             { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#16161E' },
  backBtn:            { padding: 8 },
  userInfo:           { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
  headerAvatar:       { width: 40, height: 40, borderRadius: 20 },
  avatarFallback:     { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:       { color: '#6C63FF', fontWeight: '700', fontSize: 14 },
  headerName:         { fontSize: 15, fontWeight: '700', color: '#FFF' },
  headerStatus:       { fontSize: 12, color: '#555' },
  callBtns:           { flexDirection: 'row' },
  callBtn:            { padding: 8 },
  messagesList:       { padding: 12, gap: 6, paddingBottom: 20 },
  msgRow:             { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginVertical: 2 },
  msgRowMine:         { flexDirection: 'row-reverse' },
  msgAvatar:          { width: 28, height: 28, borderRadius: 14 },
  bubbleWrapper:      { flexDirection: 'row', alignItems: 'flex-end', gap: 4, maxWidth: '78%' },
  bubbleWrapperMine:  { flexDirection: 'row-reverse' },
  menuBtn:            { padding: 4, alignSelf: 'flex-end', paddingBottom: 8 },
  bubble:             { borderRadius: 18, padding: 10, paddingHorizontal: 14 },
  bubbleOther:        { backgroundColor: '#16161E', borderBottomLeftRadius: 4 },
  bubbleMine:         { backgroundColor: '#6C63FF', borderBottomRightRadius: 4 },
  bubbleText:         { fontSize: 15, color: '#CCC', lineHeight: 22 },
  bubbleTextMine:     { color: '#FFF' },
  replyPreview:       { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  replyBar:           { width: 3, height: 30, backgroundColor: 'rgba(255,255,255,0.4)', borderRadius: 2 },
  replyPreviewText:   { color: 'rgba(255,255,255,0.6)', fontSize: 12, flex: 1 },
  reactionsDisplay:   { flexDirection: 'row', gap: 2, backgroundColor: '#1A1A2E', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 3, marginTop: 3, borderWidth: 1, borderColor: '#2A2A3A' },
  reactionDisplayText:{ fontSize: 13 },
  msgImage:           { width: 200, height: 200, borderRadius: 12 },
  audioBtn:           { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  audioWave:          { flexDirection: 'row', alignItems: 'center', gap: 2, width: 56 },
  audioBar:           { width: 3, backgroundColor: '#6C63FF', borderRadius: 2 },
  audioBarMine:       { backgroundColor: 'rgba(255,255,255,0.7)' },
  audioLabel:         { fontSize: 12, color: '#6C63FF' },
  msgMeta:            { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  msgTime:            { fontSize: 10, color: 'rgba(255,255,255,0.3)' },
  missedCallRow:      { alignItems: 'center', marginVertical: 8 },
  missedCallBox:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#1A0A0A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#3D1515' },
  missedCallText:     { color: '#FF6B6B', fontSize: 13, fontWeight: '600' },
  missedCallTime:     { color: '#555', fontSize: 11 },
  storyReplyPreview:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 8, padding: 6 },
  storyReplyThumb:    { width: 36, height: 48, borderRadius: 6 },
  storyReplyLabel:    { color: 'rgba(255,255,255,0.6)', fontSize: 12 },
  emptyChat:          { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyChatText:      { color: '#555', fontSize: 15 },
  replyToBar:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#16161E', borderTopWidth: 1, borderTopColor: '#2A2A3A', gap: 10 },
  replyToContent:     { flex: 1 },
  replyToLabel:       { color: '#6C63FF', fontSize: 12, fontWeight: '600' },
  replyToText:        { color: '#888', fontSize: 13 },
  inputArea:          { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#16161E', gap: 8, backgroundColor: '#0A0A0F' },
  attachBtn:          { padding: 10, paddingBottom: 12 },
  input:              { flex: 1, backgroundColor: '#16161E', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#FFF', maxHeight: 120, borderWidth: 1, borderColor: '#2A2A3A', minHeight: 44 },
  sendBtn:            { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
  recordingRow:       { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recordingInfo:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#1A0808', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  recDot:             { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF4444' },
  recText:            { color: '#FF4444', fontWeight: '700', fontSize: 14 },
  recHint:            { color: '#555', fontSize: 11 },
  previewAudioBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#0D0D1A', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: '#2A2A3A' },
  previewAudioDur:    { color: '#6C63FF', fontSize: 13, fontWeight: '600' },
  modalOverlay:       { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  menuSheet:          { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingBottom: 32, borderWidth: 1, borderColor: '#2A2A3A' },
  menuHandle:         { width: 40, height: 4, borderRadius: 2, backgroundColor: '#2A2A3A', alignSelf: 'center', marginBottom: 8 },
  menuPreview:        { paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#2A2A3A' },
  menuPreviewText:    { color: '#888', fontSize: 13, fontStyle: 'italic' },
  reactionsRow:       { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 12, paddingVertical: 12 },
  reactionItem:       { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  reactionItemActive: { backgroundColor: 'rgba(108,99,255,0.3)' },
  menuDivider:        { height: 1, backgroundColor: '#2A2A3A', marginVertical: 4 },
  menuItem:           { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14 },
  menuItemText:       { fontSize: 16, color: '#FFF', fontWeight: '500' },
});