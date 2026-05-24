import { useState, useEffect } from 'react';
import {
  View, Text, Image, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import api from '../../services/api';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { KEYS } from '../../services/api';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';
const GRID = 124;

export default function ProfileTab() {
  const { user, logout, updateUser } = useAuthStore();
  const { colors } = useThemeStore();
  const [posts,      setPosts]      = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const styles = StyleSheet.create({
    container:      { flex: 1, backgroundColor: colors.background },
    topBar:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
    username:       { fontSize: 18, fontWeight: '800', color: colors.text },
    profileRow:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
    avatar:         { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: colors.primary },
    avatarFallback: { backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
    avatarLetter:   { fontSize: 28, fontWeight: '700', color: colors.primary },
    stats:          { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 16 },
    stat:           { alignItems: 'center' },
    statValue:      { fontSize: 20, fontWeight: '800', color: colors.text },
    statLabel:      { fontSize: 11, color: colors.textMuted, marginTop: 2 },
    bioSection:     { paddingHorizontal: 16, paddingBottom: 12 },
    displayName:    { fontSize: 16, fontWeight: '700', color: colors.text },
    bio:            { fontSize: 14, color: colors.textSecondary, marginTop: 4 },
    editBtn:        { marginHorizontal: 16, marginBottom: 16, backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
    editBtnText:    { color: colors.text, fontWeight: '600', fontSize: 14 },
    gridDivider:    { borderTopWidth: 1, borderTopColor: colors.border, alignItems: 'center', paddingVertical: 10 },
    gridItem:       { width: GRID, height: GRID, margin: 1 },
    gridImage:      { width: '100%', height: '100%' },
    empty:          { alignItems: 'center', paddingTop: 40, gap: 8 },
    emptyText:      { color: colors.textMuted, fontSize: 14 },
    avatarContainer:{ position: 'relative' },
    cameraIcon:     { position: 'absolute', bottom: 0, right: 0, backgroundColor: colors.primary, borderRadius: 12, padding: 4, borderWidth: 2, borderColor: colors.background },
    videoIcon:      { position: 'absolute', top: 6, right: 6 },
    gridOverlay:    { position: 'absolute', bottom: 4, left: 4, flexDirection: 'row', alignItems: 'center', gap: 3 },
    gridLikes:      { color: '#FFF', fontSize: 11, fontWeight: '600' },
  });

  useEffect(() => { loadMyPosts(); }, []);

  const handleAvatarChange = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const uri      = result.assets[0].uri;
      const filename = uri.split('/').pop() ?? 'avatar.jpg';
      const formData = new FormData();
      formData.append('file', { uri, name: filename, type: 'image/jpeg' } as any);
      const { data } = await axios.post(`${API_URL}/api/users/me/avatar`, formData, {
        headers: { 'Content-Type': 'multipart/form-data', Authorization: `Bearer ${token}` },
      });
      updateUser({ avatar_url: data.avatar_url });
      Alert.alert('Succès', 'Photo de profil mise à jour !');
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour la photo.');
    }
  };

  const loadMyPosts = async () => {
    if (!user) return;
    try {
      const { data } = await api.get(`/users/${user.id}/posts`);
      setPosts(data);
    } catch { setPosts([]); }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMyPosts();
    setRefreshing(false);
  };

  const handleDeletePost = (postId: string) => {
    Alert.alert('Supprimer la publication', 'Cette publication sera définitivement supprimée.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer', style: 'destructive',
        onPress: async () => {
          try {
            await api.delete(`/posts/${postId}`);
            setPosts(prev => prev.filter(p => p.id !== postId));
            updateUser({ posts_count: (user?.posts_count ?? 1) - 1 });
          } catch { Alert.alert('Erreur', 'Impossible de supprimer ce post.'); }
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Voulez-vous vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Déconnecter', style: 'destructive', onPress: logout },
    ]);
  };

  if (!user) return null;

  const Header = () => (
    <View style={{ backgroundColor: colors.background }}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.username}>@{user.username}</Text>
        <TouchableOpacity onPress={() => router.push('/settings' as any)}>
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.profileRow}>
        <TouchableOpacity onPress={handleAvatarChange} style={styles.avatarContainer}>
          {user.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>{user.display_name[0].toUpperCase()}</Text>
            </View>
          )}
          <View style={styles.cameraIcon}>
            <Ionicons name="camera" size={14} color="#FFF" />
          </View>
        </TouchableOpacity>
        <View style={styles.stats}>
          {[
            { label: 'Posts',       value: user.posts_count,     action: null },
            { label: 'Abonnés',     value: user.followers_count, action: () => router.push(`/followers/${user.id}?type=followers` as any) },
            { label: 'Abonnements', value: user.following_count, action: () => router.push(`/followers/${user.id}?type=following` as any) },
          ].map(({ label, value, action }) => (
            <TouchableOpacity key={label} style={styles.stat} onPress={action ?? undefined}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.bioSection}>
        <Text style={styles.displayName}>{user.display_name}</Text>
        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
      </View>

      <TouchableOpacity style={styles.editBtn} onPress={() => router.push('/profile/edit' as any)}>
        <Text style={styles.editBtnText}>Modifier le profil</Text>
      </TouchableOpacity>

      <View style={styles.gridDivider}>
        <Ionicons name="grid-outline" size={22} color={colors.text} />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={item => item.id || item._id}
        numColumns={3}
        extraData={colors}
        ListHeaderComponent={<Header />}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.gridItem}
            onPress={() => router.push(`/post/${item.id || item._id}` as any)}
            onLongPress={() => handleDeletePost(item.id)}
            delayLongPress={600}
            activeOpacity={0.8}
          >
            <Image source={{ uri: item.thumbnail_url || item.media_url }} style={styles.gridImage} />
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
        )}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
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