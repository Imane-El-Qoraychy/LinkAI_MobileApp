/**
 * app/tabs/feed.tsx
 * Écran principal — fil d'actualité
 */
import { useThemeStore } from '../../store/themeStore';
import { useEffect, useCallback , useRef, useState} from 'react';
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
import StoriesBar from '../../components/stories/StoriesBar';
const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    header: {
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    logo: {
      fontSize: 28,
      fontWeight: '900',
      color: colors.primary,
      marginBottom: 10,
    },

    tabs: {
      flexDirection: 'row',
      gap: 8,
    },

    tab: {
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: colors.surface,
    },

    tabActive: {
      backgroundColor: colors.primary,
    },

    tabText: {
      color: colors.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },

    tabTextActive: {
      color: '#FFF',
    },

    empty: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 40,
      marginTop: 80,
    },

    emptyText: {
      color: colors.textMuted,
      textAlign: 'center',
      fontSize: 15,
    },

    separator: {
      height: 1,
      backgroundColor: colors.surface,
    },

    notifBtn: {
      position: 'absolute',
      right: 16,
      top: 10,
    },

    notifBadge: {
      position: 'absolute',
      top: -4,
      right: -6,
      backgroundColor: colors.danger,
      borderRadius: 10,
      minWidth: 18,
      height: 18,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 4,
    },

    notifBadgeText: {
      color: '#FFF',
      fontSize: 10,
      fontWeight: '800',
    },
  });
export default function FeedScreen() {
  const {
    posts, isLoading, isRefreshing,
    hasMore, feedType,
    fetchFeed, setFeedType,
  } = useFeedStore();

  const insets = useSafeAreaInsets();
  const { unreadCount } = useNotificationStore();
  const router = useRouter();
  const [visibleId, setVisibleId] = useState<string | null>(null);

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    setVisibleId(viewableItems[0]?.item?.id ?? null);
  }).current;
  const { colors } = useThemeStore();
  const styles = createStyles(colors);

//   const styles = StyleSheet.create({
//   container:      { flex: 1, backgroundColor: colors.background },
//   header:         { paddingHorizontal: 16, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
//   logo:           { fontSize: 28, fontWeight: '900', color: colors.primary, marginBottom: 10 },
//   tabs:           { flexDirection: 'row', gap: 8 },
//   tab:            { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surface },
//   tabActive:      { backgroundColor: colors.primary },
//   tabText:        { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
//   tabTextActive:  { color: '#FFF' },
//   empty:          { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40, marginTop: 80 },
//   emptyText:      { color: colors.textMuted, textAlign: 'center', fontSize: 15 },
//   separator:      { height: 1, backgroundColor: colors.surface },
//   notifBtn:       { position: 'absolute', right: 16, top: 10 },
//   notifBadge:     { position: 'absolute', top: -4, right: -6, backgroundColor: colors.danger, borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
//   notifBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
// });


  // Charger le feed au premier affichage
// useFocusEffect(
//   useCallback(() => {
//     fetchFeed(true);

//     return () => {
//       setVisibleId(null);
//     };
//   }, [feedType])
// );
 
useFocusEffect(
  useCallback(() => {
    fetchFeed(true);
    return () => setVisibleId(null);
  }, [feedType, fetchFeed])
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
    <Ionicons name="notifications-outline" size={26} color={colors.text} />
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
        extraData={posts}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      renderItem={({ item }) => (
        <PostCard
          post={item}
          isVisible={item.id === visibleId}
          onDeleted={(postId) => {
            useFeedStore.getState().posts &&
            useFeedStore.setState(state => ({
              posts: state.posts.filter(p => p.id !== postId)
            }));
          }}
        />
      )}
        ListHeaderComponent={
            <View>
              <StoriesBar />
              <View style={styles.separator} />
            </View>
          }
        // Pull to refresh
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => fetchFeed(true)}
            tintColor={colors.primary}
          />
        }

        // Chargement de la page suivante quand on arrive en bas
        onEndReached={() => hasMore && fetchFeed()}
        onEndReachedThreshold={0.5}

        // Loader en bas de liste
        ListFooterComponent={
          isLoading && !isRefreshing
            ? <ActivityIndicator color={colors.primary} style={{ padding: 20 }} />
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