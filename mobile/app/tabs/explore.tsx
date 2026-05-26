import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator, Dimensions,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';

const { width: W } = Dimensions.get('window');
const GRID_SIZE    = (W - 4) / 3;

export default function ExploreScreen() {
  const [query,       setQuery]       = useState('');
  const [users,       setUsers]       = useState<any[]>([]);
  const [posts,       setPosts]       = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoading,   setIsLoading]   = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [page,        setPage]        = useState(1);
  const [hasMore,     setHasMore]     = useState(true);
  const [mode,        setMode]        = useState<'grid' | 'search'>('grid');

  const isLoadingMore = useRef(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: colors.background },
  searchBar:     { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, marginHorizontal: 16, marginVertical: 10, paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: colors.border },
  searchInput:   { flex: 1, paddingVertical: 13, fontSize: 15, color: colors.text },
  sectionTitle:  { color: colors.textMuted, fontSize: 12, fontWeight: '600', paddingHorizontal: 16, paddingBottom: 6, textTransform: 'uppercase', letterSpacing: 1 },
  gridItem:      { width: GRID_SIZE, height: GRID_SIZE, margin: 0.5, position: 'relative', backgroundColor: colors.surface },
  gridImage:     { width: '100%', height: '100%' },
  videoIcon:     { position: 'absolute', top: 6, right: 6 },
  gridOverlay:   { position: 'absolute', bottom: 4, left: 4, flexDirection: 'row', alignItems: 'center', gap: 3 },
  gridLikes:     { color: '#FFF', fontSize: 11, fontWeight: '600' },
  userItem:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  userAvatar:    { width: 46, height: 46, borderRadius: 23 },
  avatarFallback:{ backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  avatarLetter:  { color: colors.primary, fontWeight: '700', fontSize: 18 },
  userInfo:      { flex: 1 },
  displayName:   { color: colors.text, fontWeight: '600', fontSize: 15 },
  username:      { color: colors.textMuted, fontSize: 13 },
  bio:           { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  separator:     { height: 1, backgroundColor: colors.surface },
  empty:         { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText:     { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
});
  useEffect(() => {
    loadExplorePosts(1, true);
  }, []);

  const loadExplorePosts = async (pageNum = 1, reset = false) => {
    if (isLoadingMore.current && !reset) return;
    isLoadingMore.current = true;

    if (reset) setIsLoading(true);

    try {
      const { data } = await api.get(`/feed/global?page=${pageNum}&limit=21`);

      if (reset) {
        setPosts(data.posts);
      } else {
        setPosts(prev => [...prev, ...data.posts]);
      }

      setPage(pageNum + 1);
      setHasMore(data.has_more);
    } catch {
      if (reset) setPosts([]);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
      isLoadingMore.current = false;
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    setPage(1);
    setHasMore(true);
    loadExplorePosts(1, true);
  };

  const handleLoadMore = () => {
    if (!hasMore || isLoadingMore.current) return;
    loadExplorePosts(page);
  };

  const handleSearch = useCallback(async (text: string) => {
    setQuery(text);
    if (text.trim().length === 0) {
      setMode('grid');
      setUsers([]);
      return;
    }
    setMode('search');
    setIsSearching(true);
    try {
      const { data } = await api.get(
        `/users/search?q=${encodeURIComponent(text.trim())}`
      );
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const renderGridPost = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.gridItem}
      onPress={() => router.push(`/post/${item.id}` as any)}
      activeOpacity={0.8}
    >
      <Image
        source={{
          uri:
            item.media_type === 'video'
              ? item.thumbnail_url
              : item.media_url
        }}
        style={styles.gridImage}
        resizeMode="cover"
      />
      {item.media_type === 'video' && (
        <View style={styles.videoIcon}>
          <Ionicons name="play" size={12} color="#FFF" />
        </View>
      )}
      <View style={styles.gridOverlay}>
        <Ionicons name="heart" size={11} color="#FFF" />
        <Text style={styles.gridLikes}>{item.likes_count}</Text>
      </View>
    </TouchableOpacity>
  );

  const renderUser = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => router.push(`/profile/${item.id}` as any)}
    >
      {item.avatar_url ? (
        <Image source={{ uri: item.avatar_url }} style={styles.userAvatar} />
      ) : (
        <View style={[styles.userAvatar, styles.avatarFallback]}>
          <Text style={styles.avatarLetter}>
            {item.display_name?.[0]?.toUpperCase() ?? '?'}
          </Text>
        </View>
      )}
      <View style={styles.userInfo}>
        <Text style={styles.displayName}>{item.display_name}</Text>
        <Text style={styles.username}>@{item.username}</Text>
        {item.bio ? <Text style={styles.bio} numberOfLines={1}>{item.bio}</Text> : null}
      </View>
      {item.is_private && <Ionicons name="lock-closed" size={14} color="#555" />}
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Barre de recherche */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Rechercher des personnes..."
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={handleSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {isSearching && <ActivityIndicator size="small" color={colors.primary} />}
        {query.length > 0 && !isSearching && (
          <TouchableOpacity onPress={() => handleSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.border} />
          </TouchableOpacity>
        )}
      </View>

      {mode === 'search' ? (
        <FlatList
          data={users}
          keyExtractor={item => item.id}
          renderItem={renderUser}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            !isSearching ? (
              <View style={styles.empty}>
                <Ionicons name="person-outline" size={48} color={colors.border} />
                <Text style={styles.emptyText}>Aucun résultat pour "{query}"</Text>
              </View>
            ) : null
          }
        />
      ) : (
        <>
          <Text style={styles.sectionTitle}>Explorer</Text>
          {isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : (
            <FlatList
              data={posts}
              keyExtractor={item => item.id}
              numColumns={3}
              renderItem={renderGridPost}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefresh}
                  tintColor={colors.primary}
                />
              }
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                hasMore && !isLoading
                  ? <ActivityIndicator color={colors.primary} style={{ padding: 16 }} />
                  : null
              }
              ListEmptyComponent={
                <View style={styles.empty}>
                  <Ionicons name="images-outline" size={48} color={colors.border} />
                  <Text style={styles.emptyText}>Aucun post public</Text>
                </View>
              }
            />
          )}
        </>
      )}
    </View>
  );
}

