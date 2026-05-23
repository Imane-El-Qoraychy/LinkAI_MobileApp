/**
 * app/tabs/inbox.tsx
 * Liste des conversations
 */
import { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Image, RefreshControl, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Alert } from 'react-native';
import { useChatStore } from '../../store/chatStore';

interface Conversation {
  id: string;
  other_user: any;
  last_message: any;
  unread_count: number;
  updated_at: string;
}

export default function InboxScreen() {
  // const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading,     setIsLoading]     = useState(true);
  const [refreshing,    setRefreshing]    = useState(false);
  const { conversations, fetchConversations, isLoadingConversations, deleteConversation } = useChatStore();

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();

  useFocusEffect(
    useCallback(() => {
      loadConversations();
    }, [])
  );

  // const loadConversations = async () => {
  //   try {
  //     const { data } = await api.get('/messages/conversations');
  //     setConversations(data);
  //   } catch {
  //     setConversations([]);
  //   } finally {
  //     setIsLoading(false);
  //     setRefreshing(false);
  //   }
  // };
  const loadConversations = async () => {
    try {
      await fetchConversations();
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadConversations();
  };

  const formatTime = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now  = new Date();
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1)  return 'maintenant';
    if (mins < 60) return `${mins}m`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h`;
    return `${Math.floor(hours / 24)}j`;
  };

  const handleDeleteConversation = (convId: string, name: string) => {
    Alert.alert(
      'Supprimer la conversation',
      `Supprimer la conversation avec ${name} ? Cette action est irréversible.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text:    'Supprimer',
          style:   'destructive',
          onPress: async () => {
            try {
              await deleteConversation(convId);
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer la conversation.');
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Conversation }) => {
    // const getLastMsgText = (lastMsg: any) => {
    //   if (!lastMsg) return 'Démarre la conversation';
    //   const text = lastMsg.text ?? '';
    //   if (text.includes('manqué')) return text;  // déjà formaté
    //   return text || 'Media';
    // };
  const getLastMsgText = (lastMsg: any) => {
    if (!lastMsg) return 'Démarre la conversation';
    const text = lastMsg.text ?? '';
    if (text.includes('manqué')) return text;  // déjà formaté
    return text || 'Media';
  };
    const other     = item.other_user;
    const hasUnread = item.unread_count > 0;
    const lastMsg   = item.last_message;

  //   return (
  //     <TouchableOpacity
  //       style={styles.convItem}
  //       onPress={() => router.push(`/chat/${item.id}` as any)}
  //       // activeOpacity={0.7}
  //       activeOpacity={0.7}
  //       // onLongPress={() => handleDeleteConversation(item.id, item.other_user?.display_name ?? '?')}
        
  //       delayLongPress={600}

  //     >
  //       {/* Avatar */}
  //       <View style={styles.avatarWrapper}>
  //         {other?.avatar_url ? (
  //           <Image source={{ uri: other.avatar_url }} style={styles.avatar} />
  //         ) : (
  //           <View style={[styles.avatar, styles.avatarFallback]}>
  //             <Text style={styles.avatarLetter}>
  //               {other?.display_name?.[0]?.toUpperCase() ?? '?'}
  //             </Text>
  //           </View>
  //         )}
  //         {other?.is_online && <View style={styles.onlineDot} />}
  //       </View>

  //       {/* Infos */}
  //       <View style={styles.convInfo}>
  //         <View style={styles.convHeader}>
  //           <Text style={[styles.convName, hasUnread && styles.convNameBold]}>
  //             {other?.display_name ?? other?.username ?? '?'}
  //           </Text>
  //           <Text style={styles.convTime}>
  //             {formatTime(item.updated_at)}
  //           </Text>
  //         </View>
  //         <View style={styles.convLastMsg}>
  //           <Text
  //             style={[styles.lastMsg, hasUnread && styles.lastMsgBold]}
  //             numberOfLines={1}
  //           >
  //             {/* {lastMsg?.text ?? 'Démarre la conversation'} */}
  //             {getLastMsgText(item.last_message)}
  //           </Text>
            
  //           {hasUnread && (
  //             <View style={styles.badge}>
  //               <Text style={styles.badgeText}>{item.unread_count}</Text>
  //             </View>
  //           )}
  //         </View>
  //       </View>
  //     </TouchableOpacity>
  //   );
  // };

  return (
    <View style={styles.convRow}>

      <TouchableOpacity
        style={[styles.convItem, { flex: 1 }]}
        onPress={() => router.push(`/chat/${item.id}` as any)}
        activeOpacity={0.7}
      >
        {/* Avatar */}
        <View style={styles.avatarWrapper}>
          {other?.avatar_url ? (
            <Image source={{ uri: other.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {other?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}

          {other?.is_online && <View style={styles.onlineDot} />}
        </View>

        {/* Infos */}
        <View style={styles.convInfo}>
          <View style={styles.convHeader}>
            <Text style={[styles.convName, hasUnread && styles.convNameBold]}>
              {other?.display_name ?? other?.username ?? '?'}
            </Text>

            <Text style={styles.convTime}>
              {formatTime(item.updated_at)}
            </Text>
          </View>

          <View style={styles.convLastMsg}>
            <Text
              style={[styles.lastMsg, hasUnread && styles.lastMsgBold]}
              numberOfLines={1}
            >
              {getLastMsgText(item.last_message)}
            </Text>

            {hasUnread && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{item.unread_count}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {/* Bouton menu */}
      <TouchableOpacity
        style={styles.convMenuBtn}
        onPress={() => {
          Alert.alert(
            item.other_user?.display_name ?? 'Conversation',
            'Que voulez-vous faire ?',
            [
              {
                text: '🗑️ Supprimer la conversation',
                style: 'destructive',
                onPress: () =>
                  handleDeleteConversation(
                    item.id,
                    item.other_user?.display_name ?? '?'
                  ),
              },
              { text: 'Annuler', style: 'cancel' },
            ]
          );
        }}
      >
        <Ionicons name="ellipsis-vertical" size={18} color="#555" />
      </TouchableOpacity>

    </View>
  );
};
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
        <TouchableOpacity onPress={() => router.push('/tabs/explore' as any)}>
          <Ionicons name="create-outline" size={24} color="#6C63FF" />
        </TouchableOpacity>
      </View>

      {/* Liste */}
      {isLoading ? (
        <ActivityIndicator color="#6C63FF" style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#6C63FF"
            />
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={64} color="#2A2A3A" />
              <Text style={styles.emptyTitle}>Aucun message</Text>
              <Text style={styles.emptyText}>
                Va dans Explore pour trouver des personnes
              </Text>
            </View>
          }
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: '#0A0A0F' },
  header:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  title:         { fontSize: 24, fontWeight: '800', color: '#FFF' },
  convItem:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  avatarWrapper: { position: 'relative' },
  avatar:        { width: 52, height: 52, borderRadius: 26 },
  avatarFallback:{ backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:  { color: '#6C63FF', fontSize: 20, fontWeight: '700' },
  onlineDot:     { position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#22C55E', borderWidth: 2, borderColor: '#0A0A0F' },
  convInfo:      { flex: 1 },
  convHeader:    { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  convName:      { fontSize: 15, color: '#CCC', fontWeight: '500' },
  convNameBold:  { color: '#FFF', fontWeight: '700' },
  convTime:      { fontSize: 12, color: '#555' },
  convLastMsg:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  lastMsg:       { flex: 1, fontSize: 13, color: '#555' },
  lastMsgBold:   { color: '#AAA', fontWeight: '600' },
  badge:         { backgroundColor: '#6C63FF', borderRadius: 10, minWidth: 20, height: 20, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  badgeText:     { color: '#FFF', fontSize: 11, fontWeight: '700' },
  separator:     { height: 1, backgroundColor: '#16161E', marginLeft: 80 },
  empty:         { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyTitle:    { fontSize: 20, fontWeight: '700', color: '#FFF' },
  emptyText:     { fontSize: 14, color: '#555', textAlign: 'center' },
  convRow:     { flexDirection: 'row', alignItems: 'center' },
  convMenuBtn: { padding: 12, paddingLeft: 4 },
});
