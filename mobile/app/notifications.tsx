/**
 * app/notifications.tsx
 * Écran liste des notifications — style Instagram
 */
import { useThemeStore } from '../store/themeStore';
import { useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator, RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNotificationStore, Notification } from '../store/notificationStore';
import { formatDistanceToNow } from 'date-fns';
import { fr } from 'date-fns/locale';

const NOTIF_ICON: Record<string, { name: keyof typeof Ionicons.glyphMap; color: string }> = {
  like:           { name: 'heart',        color: '#FF4D6D' },
  comment:        { name: 'chatbubble',   color: '#6C63FF' },
  reply:          { name: 'chatbubble',   color: '#6C63FF' },
  mention:        { name: 'at',           color: '#F59E0B' },
  follow:         { name: 'person-add',   color: '#22C55E' },
  follow_accept:  { name: 'person-circle',color: '#22C55E' },
  message:        { name: 'chatbubbles',  color: '#6C63FF' },
  voice_message:  { name: 'mic',          color: '#8B5CF6' },
  image_message:  { name: 'image',        color: '#06B6D4' },
  call_incoming:  { name: 'call',         color: '#22C55E' },
  call_missed:    { name: 'call',         color: '#FF4444' },
  call_declined:  { name: 'call',         color: '#FF8C00' },
  call_ended:     { name: 'call',         color: '#888'    },
};

export default function NotificationsScreen() {
  const {
    notifications, unreadCount, isLoading, hasMore,
    fetchNotifications, fetchUnreadCount, markAllRead, markOneRead,
  } = useNotificationStore();

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: colors.background },
  header:        { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  backBtn:       { padding: 8 },
  title:         { flex: 1, fontSize: 18, fontWeight: '800', color: colors.text, marginLeft: 4 },
  markAllBtn:    { paddingHorizontal: 12, paddingVertical: 6 },
  markAllText:   { color: colors.primary, fontSize: 14, fontWeight: '600' },
  item:          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  itemUnread:    { backgroundColor: 'rgba(108,99,255,0.05)' },
  avatarWrapper: { position: 'relative' },
  avatar:        { width: 50, height: 50, borderRadius: 25 },
  avatarFallback:{ backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  avatarLetter:  { color: colors.primary, fontWeight: '700', fontSize: 20 },
  typeBadge:     { position: 'absolute', bottom: -2, right: -2, width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: colors.background },
  textArea:      { flex: 1 },
  notifText:     { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  senderName:    { color: colors.text, fontWeight: '700' },
  time:          { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  postThumb:     { width: 48, height: 48, borderRadius: 8, backgroundColor: colors.surface },
  unreadDot:     { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  separator:     { height: 1, backgroundColor: colors.surface },
  empty:         { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyTitle:    { fontSize: 20, fontWeight: '700', color: colors.text },
  emptyText:     { fontSize: 14, color: colors.textMuted, textAlign: 'center' },
});
  useEffect(() => {
    fetchNotifications(true);
    fetchUnreadCount();
  }, []);

  const handlePress = (notif: Notification) => {
    markOneRead(notif.id);

    if (notif.post_id) {
      router.push(`/post/${notif.post_id}` as any);
    } else if (notif.conversation_id) {
      router.push(`/chat/${notif.conversation_id}` as any);
    } else if (notif.sender?.id) {
      router.push(`/profile/${notif.sender.id}` as any);
    }
  };

  const renderItem = useCallback(({ item }: { item: Notification }) => {
    const iconCfg = NOTIF_ICON[item.notif_type] ?? { name: 'notifications' as any, color: '#6C63FF' };

    return (
      <TouchableOpacity
        style={[styles.item, !item.is_read && styles.itemUnread]}
        onPress={() => handlePress(item)}
        activeOpacity={0.7}
      >
        {/* Avatar + badge icône */}
        <View style={styles.avatarWrapper}>
          {item.sender?.avatar_url ? (
            <Image source={{ uri: item.sender.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {item.sender?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          {/* Badge type */}
          <View style={[styles.typeBadge, { backgroundColor: iconCfg.color }]}>
            <Ionicons name={iconCfg.name} size={10} color="#FFF" />
          </View>
        </View>

        {/* Texte */}
        <View style={styles.textArea}>
          <Text style={styles.notifText} numberOfLines={2}>
            <Text style={styles.senderName}>
              {item.sender?.display_name ?? item.sender?.username ?? '?'}{' '}
            </Text>
            {item.preview_text}
          </Text>
          <Text style={styles.time}>
            {formatDistanceToNow(new Date(item.created_at), { locale: fr, addSuffix: true })}
          </Text>
        </View>

        {/* Miniature post si disponible */}
        {item.post?.media_url ? (
          <Image source={{ uri: item.post.media_url }} style={styles.postThumb} />
        ) : null}

        {/* Point non lu */}
        {!item.is_read && <View style={styles.unreadDot} />}
      </TouchableOpacity>
    );
  }, [styles, colors]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Notifications</Text>
        {unreadCount > 0 && (
          <TouchableOpacity onPress={markAllRead} style={styles.markAllBtn}>
            <Text style={styles.markAllText}>Tout lire</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={notifications}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={isLoading && notifications.length === 0}
            onRefresh={() => fetchNotifications(true)}
            tintColor={colors.primary}
          />
        }
        onEndReached={() => hasMore && fetchNotifications()}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          isLoading && notifications.length > 0
            ? <ActivityIndicator color={colors.primary} style={{ padding: 16 }} />
            : null
        }
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-outline" size={64} color={colors.border} />
              <Text style={styles.emptyTitle}>Aucune notification</Text>
              <Text style={styles.emptyText}>
                Vos notifications apparaîtront ici
              </Text>
            </View>
          ) : <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        }
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

