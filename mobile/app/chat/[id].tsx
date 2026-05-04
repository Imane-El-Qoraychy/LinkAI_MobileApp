/**
 * app/chat/[id].tsx
 * Écran de conversation
 */

import { useState, useEffect, useRef } from 'react';
import { wsService } from '../../services/websocket';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Image, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function ChatScreen() {
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();

  const [messages,   setMessages]   = useState<any[]>([]);
  const [otherUser,  setOtherUser]  = useState<any>(null);
  const [text,       setText]       = useState('');
  const [isLoading,  setIsLoading]  = useState(true);
  const [isSending,  setIsSending]  = useState(false);

  const flatListRef = useRef<FlatList>(null);

  //modification useeffect 
  useEffect(() => {
  loadData();

  // Écouter les nouveaux messages en temps réel
  const unsub = wsService.on('new_message', (data: any) => {
    const msg = data.message;
    if (msg.conversation_id === conversationId) {
      setMessages(prev => {
        // Éviter les doublons
        if (prev.find(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      // Marquer comme lu
      wsService.markAsRead(conversationId);
      // Scroll vers le bas
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    }
  });

  // Marquer les messages comme lus quand on ouvre la conv
  wsService.markAsRead(conversationId);

  return () => unsub();
}, [conversationId]);

  const loadData = async () => {
    try {
      // Charger les infos de la conversation
      const convsRes = await api.get('/messages/conversations');
      const conv = convsRes.data.find((c: any) => c.id === conversationId);
      if (conv) setOtherUser(conv.other_user);

      // Charger les messages
      const msgsRes = await api.get(`/messages/conversations/${conversationId}/messages`);
      setMessages(msgsRes.data);
    } catch {
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async () => {
    if (!text.trim() || isSending) return;

    const msgText = text.trim();
    setText('');
    setIsSending(true);

    // Ajout optimiste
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

    // Scroll vers le bas
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const { data } = await api.post(
        `/messages/conversations/${conversationId}/messages`,
        { msg_type: 'text', content: msgText }
      );
      // Remplacer le message temporaire par le vrai
      setMessages(prev => prev.map(m => m.id === tempMsg.id ? { ...data, sender: user } : m));
    } catch {
      // Supprimer le message temporaire si erreur
      setMessages(prev => prev.filter(m => m.id !== tempMsg.id));
      setText(msgText);
    } finally {
      setIsSending(false);
    }
  };

  const renderMessage = ({ item }: { item: any }) => {
    const isMine = item.sender_id === user?.id || item.sender?.id === user?.id;

    return (
      <View style={[styles.msgRow, isMine && styles.msgRowMine]}>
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

        <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
          <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
            {item.content}
          </Text>
          <View style={styles.msgMeta}>
            <Text style={styles.msgTime}>
              {new Date(item.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </Text>
            {isMine && (
              <Ionicons
                name={item.status === 'read' ? 'checkmark-done' : 'checkmark'}
                size={12}
                color={item.status === 'read' ? '#6C63FF' : 'rgba(255,255,255,0.4)'}
              />
            )}
          </View>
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
            <Text style={styles.headerName}>
              {otherUser?.display_name ?? '...'}
            </Text>
            <Text style={styles.headerStatus}>
              {otherUser?.is_online ? '🟢 En ligne' : 'Hors ligne'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Boutons appel  Remplace les deux boutons d'appel par :*/}
       
              
        <View style={styles.callBtns}>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => {
              if (otherUser?.id) {
                router.push(`/call/audio?userId=${otherUser.id}&callType=audio` as any);
              }
            }}
          >
            <Ionicons name="call-outline" size={22} color="#6C63FF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => {
              if (otherUser?.id) {
                router.push(`/call/video?userId=${otherUser.id}&callType=video` as any);
              }
            }}
          >
            <Ionicons name="videocam-outline" size={22} color="#6C63FF" />
          </TouchableOpacity>
        </View>
        </View>
      {/* Messages */}
      {isLoading ? (
        <ActivityIndicator color="#6C63FF" style={{ flex: 1 }} />
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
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
        <TextInput
          style={styles.input}
          placeholder="Message..."
          placeholderTextColor="#555"
          value={text}
          onChangeText={setText}
          multiline
          maxLength={1000}
          returnKeyType="send"
          onSubmitEditing={handleSend}
        />
        <TouchableOpacity
          style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!text.trim() || isSending}
        >
          {isSending
            ? <ActivityIndicator size="small" color="#FFF" />
            : <Ionicons name="send" size={20} color="#FFF" />
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#0A0A0F' },
  header:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#16161E' },
  backBtn:         { padding: 8 },
  userInfo:        { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
  headerAvatar:    { width: 40, height: 40, borderRadius: 20 },
  avatarFallback:  { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:    { color: '#6C63FF', fontWeight: '700', fontSize: 16 },
  headerName:      { fontSize: 15, fontWeight: '700', color: '#FFF' },
  headerStatus:    { fontSize: 12, color: '#555' },
  callBtns:        { flexDirection: 'row' },
  callBtn:         { padding: 8 },
  messagesList:    { padding: 12, gap: 8 },
  msgRow:          { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginVertical: 2 },
  msgRowMine:      { flexDirection: 'row-reverse' },
  msgAvatar:       { width: 28, height: 28, borderRadius: 14 },
  bubble:          { maxWidth: '75%', borderRadius: 18, padding: 10, paddingHorizontal: 14 },
  bubbleOther:     { backgroundColor: '#16161E', borderBottomLeftRadius: 4 },
  bubbleMine:      { backgroundColor: '#6C63FF', borderBottomRightRadius: 4 },
  bubbleText:      { fontSize: 15, color: '#CCC', lineHeight: 22 },
  bubbleTextMine:  { color: '#FFF' },
  msgMeta:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 4 },
  msgTime:         { fontSize: 10, color: 'rgba(255,255,255,0.3)' },
  emptyChat:       { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 80 },
  emptyChatText:   { color: '#555', fontSize: 15 },
  inputArea:       { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#16161E', gap: 8 },
  input:           { flex: 1, backgroundColor: '#16161E', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#FFF', maxHeight: 120, borderWidth: 1, borderColor: '#2A2A3A' },
  sendBtn:         { width: 44, height: 44, borderRadius: 22, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.4 },
});