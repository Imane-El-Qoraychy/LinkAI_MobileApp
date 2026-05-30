/**
 * app/chat/ai.tsx
 * Conversation avec l'assistant IA LinkAI
 */
import { useState, useRef, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, KeyboardAvoidingView, Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

import { useKeyboardOffset } from '../../hooks/useKeyboardOffset';

interface Message {
  id:      string;
  role:    'user' | 'assistant';
  content: string;
  time:    string;
}

const SUGGESTIONS = [
  "Comment améliorer mon profil ?",
  "Donne-moi des idées de captions",
  "Comment avoir plus d'abonnés ?",
  "Aide-moi à écrire un post",
];

export default function AIChatScreen() {
  const { user }    = useAuthStore();
  const { colors }  = useThemeStore();
  const router      = useRouter();
  const insets      = useSafeAreaInsets();

  const keyboardOffset = useKeyboardOffset();

  const [messages,    setMessages]    = useState<Message[]>([
    {
      id:      '0',
      role:    'assistant',
      content: `Bonjour ${user?.display_name ?? ''} ! 👋 Je suis votre assistant IA LinkAI. Je peux vous aider avec votre profil, vos publications, ou toute autre question. Comment puis-je vous aider ?`,
      time:    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    }
  ]);
  const [text,        setText]        = useState('');
  const [isLoading,   setIsLoading]   = useState(false);

  const flatListRef = useRef<FlatList>(null);

  const sendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    const userMsg: Message = {
      id:      `u_${Date.now()}`,
      role:    'user',
      content: content.trim(),
      time:    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setText('');
    setIsLoading(true);

    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      // Préparer l'historique
      const history = messages.map(m => ({
        role:    m.role,
        content: m.content,
      }));

      const { data } = await api.post('/messages/ai/chat', {
        message: content.trim(),
        history,
      });

      const aiMsg: Message = {
        id:      `ai_${Date.now()}`,
        role:    'assistant',
        content: data.response,
        time:    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages(prev => [...prev, aiMsg]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);

    } catch {
      const errMsg: Message = {
        id:      `err_${Date.now()}`,
        role:    'assistant',
        content: '🤖 Désolé, je ne suis pas disponible pour le moment.',
        time:    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isUser = item.role === 'user';

    return (
      <View style={[styles.msgRow, isUser && styles.msgRowUser]}>
        {!isUser && (
          <View style={[styles.aiAvatar, { backgroundColor: colors.primary }]}>
            <Ionicons name="sparkles" size={16} color="#FFF" />
          </View>
        )}

        <View style={[
          styles.bubble,
          isUser
            ? { backgroundColor: colors.primary }
            : { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }
        ]}>
          <Text style={[
            styles.bubbleText,
            { color: isUser ? '#FFF' : colors.text }
          ]}>
            {item.content}
          </Text>
          <Text style={[styles.msgTime, { color: isUser ? 'rgba(255,255,255,0.6)' : colors.textMuted }]}>
            {item.time}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={[styles.aiAvatarHeader, { backgroundColor: colors.primary }]}>
            <Ionicons name="sparkles" size={18} color="#FFF" />
          </View>
          <View>
            <Text style={[styles.headerName, { color: colors.text }]}>
              Assistant IA LinkAI
            </Text>
            <Text style={[styles.headerStatus, { color: colors.success }]}>
              🟢 En ligne
            </Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => setMessages([{
            id:      '0',
            role:    'assistant',
            content: `Bonjour ${user?.display_name} ! Comment puis-je vous aider ?`,
            time:    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
          }])}
        >
          <Ionicons name="refresh-outline" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Messages */}
      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={item => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messagesList}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: false })
        }
        ListFooterComponent={
          isLoading ? (
            <View style={styles.typingRow}>
              <View style={[styles.aiAvatar, { backgroundColor: colors.primary }]}>
                <Ionicons name="sparkles" size={16} color="#FFF" />
              </View>
              <View style={[styles.typingBubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={[styles.typingText, { color: colors.textSecondary }]}>
                  En train d'écrire...
                </Text>
              </View>
            </View>
          ) : null
        }
      />

      {/* Suggestions si peu de messages */}
      {messages.length <= 2 && (
        <View style={styles.suggestions}>
          {SUGGESTIONS.map((s, i) => (
            <TouchableOpacity
              key={i}
              style={[styles.suggestionChip, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => sendMessage(s)}
            >
              <Text style={[styles.suggestionText, { color: colors.primary }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Zone de saisie */}
      <View style={[
        styles.inputArea,
        { paddingBottom: insets.bottom + 8, borderTopColor: colors.border, backgroundColor: colors.background },
        { marginBottom: keyboardOffset }
      ]}>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.text }]}
          placeholder="Posez votre question..."
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={500}
          returnKeyType="send"
          onSubmitEditing={() => sendMessage(text)}
        />
        <TouchableOpacity
          style={[
            styles.sendBtn,
            { backgroundColor: text.trim() ? colors.primary : colors.surface }
          ]}
          onPress={() => sendMessage(text)}
          disabled={!text.trim() || isLoading}
        >
          <Ionicons
            name="send"
            size={20}
            color={text.trim() ? '#FFF' : colors.textMuted}
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1 },
  header:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1 },
  backBtn:         { padding: 8 },
  headerInfo:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, marginLeft: 4 },
  aiAvatarHeader:  { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  headerName:      { fontSize: 15, fontWeight: '700' },
  headerStatus:    { fontSize: 12 },
  messagesList:    { padding: 16, gap: 12, paddingBottom: 8 },
  msgRow:          { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowUser:      { flexDirection: 'row-reverse' },
  aiAvatar:        { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  bubble:          { maxWidth: '78%', borderRadius: 18, padding: 12, paddingHorizontal: 14 },
  bubbleText:      { fontSize: 15, lineHeight: 22 },
  msgTime:         { fontSize: 10, marginTop: 4, textAlign: 'right' },
  typingRow:       { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  typingBubble:    { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 18, padding: 12, borderWidth: 1 },
  typingText:      { fontSize: 13, fontStyle: 'italic' },
  suggestions:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  suggestionChip:  { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  suggestionText:  { fontSize: 13, fontWeight: '500' },
  inputArea:       { flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1, gap: 8 },
  input:           { flex: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, maxHeight: 120, borderWidth: 1 },
  sendBtn:         { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
});