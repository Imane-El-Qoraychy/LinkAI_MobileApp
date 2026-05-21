/**
 * app/tabs/feed.tsx
 * Écran principal — fil d'actualité
 */
import { useEffect, useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import {
  View, FlatList, RefreshControl,
  ActivityIndicator, Text, StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFeedStore } from '../../store/feedStore';
import PostCard from '../../components/feed/PostCard';
import { useNotificationStore } from '../../store/notificationStore';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';//chat

export default function FeedScreen() {
  const {
    posts, isLoading, isRefreshing,
    hasMore, feedType,
    fetchFeed, setFeedType,
  } = useFeedStore();

  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotificationStore();
  const router = useRouter();

  // Charger le feed au premier affichage
  useFocusEffect(
    useCallback(() => {
      fetchFeed(true);
    }, [feedType])
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* ── Header ── */}

<View style={styles.header}>
  <Text style={styles.logo}>LinkAI</Text>

  {/* Notifications bell */}
  <TouchableOpacity
    style={styles.notifBtn}
    onPress={() => router.push('/notifications' as any)}
  >
    <Ionicons name="notifications-outline" size={26} color="#FFF" />
    {unreadCount > 0 && (
      <View style={styles.notifBadge}>
        <Text style={styles.notifBadgeText}>
          {unreadCount > 9 ? '9+' : unreadCount}
        </Text>
      </View>
    )}
  </TouchableOpacity>

  {/* Tabs */}
  <View style={styles.tabs}>
    {(['following', 'global'] as const).map(type => (
      <TouchableOpacity
        key={type}
        onPress={() => setFeedType(type)}
        style={[styles.tab, feedType === type && styles.tabActive]}
      >
        <Text style={[styles.tabText, feedType === type && styles.tabTextActive]}>
          {type === 'following' ? 'Abonnements' : 'Global'}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
</View>
       

      {/* ── Liste des posts ── */}
      <FlatList
        data={posts}
        keyExtractor={item => item.id}
        renderItem={({ item }) => <PostCard post={item} />}

        // Pull to refresh
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchFeed(true)}
            tintColor="#6C63FF"
          />
        }

        // Chargement de la page suivante quand on arrive en bas
        onEndReached={() => hasMore && fetchFeed()}
        onEndReachedThreshold={0.5}

        // Loader en bas de liste
        ListFooterComponent={
          isLoading && !isRefreshing
            ? <ActivityIndicator color="#6C63FF" style={{ padding: 20 }} />
            : null
        }

        // Message si aucun post
        ListEmptyComponent={
          !isLoading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {feedType === 'following'
                  ? 'Suivez des personnes pour voir leur contenu ici.'
                  : 'Aucune publication disponible.'}
              </Text>
            </View>
          ) : null
        }

        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#0A0A0F' },
  header:          { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#16161E' },
  logo:            { fontSize: 28, fontWeight: '900', color: '#6C63FF', marginBottom: 10 },
  tabs:            { flexDirection: 'row', gap: 8 },
  tab:             { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: '#16161E' },
  tabActive:       { backgroundColor: '#6C63FF' },
  tabText:         { color: '#888', fontSize: 13, fontWeight: '600' },
  tabTextActive:   { color: '#FFF' },
  empty:           { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 80 },
  emptyText:       { color: '#555', textAlign: 'center', fontSize: 15 },
  separator:       { height: 1, backgroundColor: '#16161E' },
  notifBtn:       { position: 'absolute', right: 16, top: 10 },
  notifBadge:     { position: 'absolute', top: -4, right: -6, backgroundColor: '#FF4444', borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  notifBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
});