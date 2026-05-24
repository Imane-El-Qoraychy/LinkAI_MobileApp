import { useState, useEffect } from 'react';
import {
  View, Text, Image, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

const GRID = 124;

export default function UserProfileScreen() {
  const { id }       = useLocalSearchParams<{ id: string }>();
  const { user: me } = useAuthStore();
  const router       = useRouter();
  const insets       = useSafeAreaInsets();
  const { colors }   = useThemeStore();

  const [profile,       setProfile]      = useState<any>(null);
  const [posts,         setPosts]        = useState<any[]>([]);
  const [isFollowing,   setIsFollowing]  = useState(false);
  const [isLoading,     setIsLoading]    = useState(true);
  const [followLoading, setFollowLoading] = useState(false);

  const isMe = id === me?.id;

  const styles = StyleSheet.create({
    container:     { flex: 1, backgroundColor: colors.background },
    loader:        { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
    nav:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8 },
    backBtn:       { padding: 8 },
    navTitle:      { fontSize: 16, fontWeight: '700', color: colors.text },
    profileRow:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
    avatar:        { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: colors.primary },
    avatarFallback:{ backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
    avatarLetter:  { fontSize: 28, fontWeight: '700', color: colors.primary },
    stats:         { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 16 },
    stat:          { alignItems: 'center' },
    statValue:     { fontSize: 20, fontWeight: '800', color: colors.text },
    statLabel:     { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    bioSection:    { paddingHorizontal: 16, paddingBottom: 12 },
    displayName:   { fontSize: 16, fontWeight: '700', color: colors.text },
    bio:           { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    online:        { fontSize: 12, color: colors.success, marginTop: 4 },
    actions:       { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 16 },
    followBtn:     { flex: 1, backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
    followingBtn:  { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    followBtnText: { color: colors.text, fontWeight: '700', fontSize: 14 },
    msgBtn:        { flex: 1, backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    msgBtnText:    { color: colors.text, fontWeight: '600', fontSize: 14 },
    gridDivider:   { borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center', paddingVertical: 10 },
    gridItem:      { width: GRID, height: GRID, margin: 1 },
    gridImage:     { width: '100%', height: '100%' },
    empty:         { alignItems: 'center', paddingTop: 40, gap: 8 },
    emptyText:     { color: colors.textMuted, fontSize: 14 },
  });

  useEffect(() => { if (id) loadProfile(); }, [id]);

  const loadProfile = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get(`/users/${id}`);
      setProfile(data);
      const followingRes = await api.get(`/users/${me?.id}/following`).catch(() => ({ data: [] }));
      setIsFollowing(followingRes.data.some((u: any) => (u.id || u._id) === id));
      const feedRes = await api.get('/feed/global?limit=50').catch(() => ({ data: { posts: [] } }));
      setPosts(feedRes.data.posts.filter((p: any) => p.author?.id === id));
    } catch {
      Alert.alert('Erreur', 'Impossible de charger le profil.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFollow = async () => {
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await api.delete(`/users/${id}/follow`);
        setIsFollowing(false);
        setProfile((p: any) => p ? { ...p, followers_count: p.followers_count - 1 } : p);
      } else {
        await api.post(`/users/${id}/follow`);
        setIsFollowing(true);
        setProfile((p: any) => p ? { ...p, followers_count: p.followers_count + 1 } : p);
      }
    } catch {
      Alert.alert('Erreur', 'Action impossible.');
    } finally {
      setFollowLoading(false);
    }
  };

  const handleMessage = async () => {
    try {
      const { data } = await api.post(`/messages/conversations/${id}/start`);
      router.push(`/chat/${data.id}` as any);
    } catch {
      Alert.alert('Erreur', "Impossible d'ouvrir la conversation.");
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!profile) return null;

  const Header = () => (
    <View style={{ backgroundColor: colors.background }}>
      <View style={[styles.nav, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>@{profile.username}</Text>
        <View style={{ width: 42 }} />
      </View>

      <View style={styles.profileRow}>
        {profile.avatar_url ? (
          <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>{profile.display_name?.[0]?.toUpperCase() ?? '?'}</Text>
          </View>
        )}
        <View style={styles.stats}>
          {[
            { label: 'Posts',       value: profile.posts_count,     action: null },
            { label: 'Abonnés',     value: profile.followers_count, action: () => router.push(`/followers/${profile.id}?type=followers` as any) },
            { label: 'Abonnements', value: profile.following_count, action: () => router.push(`/followers/${profile.id}?type=following` as any) },
          ].map(({ label, value, action }) => (
            <TouchableOpacity key={label} style={styles.stat} onPress={action ?? undefined}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.bioSection}>
        <Text style={styles.displayName}>{profile.display_name}</Text>
        {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
        {profile.is_online && <Text style={styles.online}>🟢 En ligne</Text>}
      </View>

      {!isMe && (
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.followBtn, isFollowing && styles.followingBtn]}
            onPress={handleFollow}
            disabled={followLoading}
          >
            {followLoading
              ? <ActivityIndicator size="small" color={colors.text} />
              : <Text style={styles.followBtnText}>{isFollowing ? 'Abonné(e) ✓' : 'Suivre'}</Text>
            }
          </TouchableOpacity>
          <TouchableOpacity style={styles.msgBtn} onPress={handleMessage}>
            <Text style={styles.msgBtnText}>Message</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.gridDivider}>
        <Ionicons name="grid-outline" size={22} color={colors.text} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={item => item.id}
        numColumns={3}
        extraData={colors}
        ListHeaderComponent={<Header />}
        renderItem={({ item }) => (
          <View style={styles.gridItem}>
            <Image source={{ uri: item.thumbnail_url || item.media_url }} style={styles.gridImage} />
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="images-outline" size={40} color={colors.border} />
            <Text style={styles.emptyText}>Aucune publication</Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}