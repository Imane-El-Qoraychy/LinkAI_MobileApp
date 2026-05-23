/**
 * app/tabs/profile.tsx
 * Mon profil personnel
 */
import { useState, useEffect } from 'react';
import {
  View, Text, Image, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { KEYS } from '../../services/api';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export default function ProfileTab() {
  const { user, logout, updateUser} = useAuthStore();
  const [posts,      setPosts]      = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadMyPosts();
  }, []);
  
  const handleAvatarChange = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets[0]) return;

    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const uri      = result.assets[0].uri;
      const filename = uri.split('/').pop() ?? 'avatar.jpg';

      const formData = new FormData();
      formData.append('file', { uri, name: filename, type: 'image/jpeg' } as any);

      const { data } = await axios.post(`${API_URL}/api/users/me/avatar`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization:  `Bearer ${token}`,
        },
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
    } catch {
      setPosts([]);
    }
  };
  
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadMyPosts();
    setRefreshing(false);
  };

  const handleDeletePost = (postId: string) => {
    Alert.alert(
      'Supprimer la publication',
      'Cette publication sera définitivement supprimée.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text:    'Supprimer',
          style:   'destructive',
          onPress: async () => {
            try {
              await api.delete(`/posts/${postId}`);
              setPosts(prev => prev.filter(p => p.id !== postId));
              updateUser({ posts_count: (user?.posts_count ?? 1) - 1 });
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer ce post.');
            }
          },
        },
      ]
    );
  };

const handleDeleteAccount = () => {
  Alert.alert(
    '⚠️ Supprimer le compte',
    'Cette action est IRRÉVERSIBLE. Votre compte, vos posts, vos messages et toutes vos données seront définitivement supprimés.',
    [
      { text: 'Annuler', style: 'cancel' },
      {
        text:    'Supprimer définitivement',
        style:   'destructive',
        onPress: async () => {
          try {
            await api.delete('/users/me');
            await logout();
          } catch {
            Alert.alert('Erreur', 'Impossible de supprimer le compte.');
          }
        },
      },
    ]
  );
};

  const handleLogout = () => {
    Alert.alert(
      'Déconnexion',
      'Voulez-vous vous déconnecter ?',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Déconnecter', style: 'destructive', onPress: logout },
      ]
    );
  };

  if (!user) return null;

  const Header = () => (
    <View>
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.username}>@{user.username}</Text>
        <TouchableOpacity onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color="#FF6B6B" />
        </TouchableOpacity>
      </View>

      {/* Infos */}
      <View style={styles.profileRow}>
        
        <TouchableOpacity onPress={handleAvatarChange} style={styles.avatarContainer}>
          {user.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {user.display_name[0].toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.cameraIcon}>
            <Ionicons name="camera" size={14} color="#FFF" />
          </View>
        </TouchableOpacity>
        <View style={styles.stats}>
          {[
            { label: 'Posts',        value: user.posts_count,     action: null },
            { label: 'Abonnés',      value: user.followers_count, action: () => router.push(`/followers/${user.id}?type=followers` as any) },
            { label: 'Abonnements',  value: user.following_count, action: () => router.push(`/followers/${user.id}?type=following` as any) },
          ].map(({ label, value, action }) => (
            <TouchableOpacity key={label} style={styles.stat} onPress={action ?? undefined}>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Bio */}
      <View style={styles.bioSection}>
        <Text style={styles.displayName}>{user.display_name}</Text>
        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
      </View>

      {/* Bouton modifier */}
      <TouchableOpacity
        style={styles.editBtn}
        onPress={() => router.push('/profile/edit' as any)}
      >
      <TouchableOpacity
        onPress={handleDeleteAccount}
        style={styles.deleteAccountBtn}
      >
        <Ionicons name="trash-outline" size={16} color="#FF4444" />
        <Text style={styles.deleteAccountText}>Supprimer le compte</Text>
      </TouchableOpacity> 
        <Text style={styles.editBtnText}>Modifier le profil</Text>
      </TouchableOpacity>

      {/* Grille */}
      <View style={styles.gridDivider}>
        <Ionicons name="grid-outline" size={22} color="#FFF" />
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={item => item.id || item._id}
        numColumns={3}
        ListHeaderComponent={Header}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.gridItem}
            onPress={() => router.push(`/post/${item.id || item._id}` as any)}
            onLongPress={() => handleDeletePost(item.id)}
            delayLongPress={600}
            activeOpacity={0.8}
          >
            <Image source={{ uri: item.media_url }} style={styles.gridImage} />
            {item.media_type === 'video' && (
              <View style={styles.videoIcon}>
                <Ionicons name="play" size={12} color="#FFF" />
              </View>
            )}
            {/* Likes count */}
            <View style={styles.gridOverlay}>
              <Ionicons name="heart" size={11} color="#FFF" />
              <Text style={styles.gridLikes}>{item.likes_count}</Text>
            </View>
          </TouchableOpacity>
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#6C63FF"
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="images-outline" size={40} color="#2A2A3A" />
            <Text style={styles.emptyText}>Aucune publication</Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const GRID = 124;
const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: '#0A0A0F' },
  topBar:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  username:      { fontSize: 18, fontWeight: '800', color: '#FFF' },
  profileRow:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  avatar:        { width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: '#6C63FF' },
  avatarFallback:{ backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:  { fontSize: 28, fontWeight: '700', color: '#6C63FF' },
  stats:         { flex: 1, flexDirection: 'row', justifyContent: 'space-around', marginLeft: 16 },
  stat:          { alignItems: 'center' },
  statValue:     { fontSize: 20, fontWeight: '800', color: '#FFF' },
  statLabel:     { fontSize: 11, color: '#555', marginTop: 2 },
  bioSection:    { paddingHorizontal: 16, paddingBottom: 12 },
  displayName:   { fontSize: 16, fontWeight: '700', color: '#FFF' },
  bio:           { fontSize: 14, color: '#AAA', marginTop: 4 },
  editBtn:       { marginHorizontal: 16, marginBottom: 16, backgroundColor: '#16161E', borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#2A2A3A' },
  editBtnText:   { color: '#FFF', fontWeight: '600', fontSize: 14 },
  gridDivider:   { borderTopWidth: 1, borderTopColor: '#16161E', alignItems: 'center', paddingVertical: 10 },
  gridItem:      { width: GRID, height: GRID, margin: 1 },
  gridImage:     { width: '100%', height: '100%' },
  empty:         { alignItems: 'center', paddingTop: 40, gap: 8 },
  emptyText:     { color: '#555', fontSize: 14 },
  avatarContainer: { position: 'relative' },
  cameraIcon:      { position: 'absolute', bottom: 0, right: 0, backgroundColor: '#6C63FF', borderRadius: 12, padding: 4, borderWidth: 2, borderColor: '#0A0A0F' },
  videoIcon:   { position: 'absolute', top: 6, right: 6 },
  gridOverlay: { position: 'absolute', bottom: 4, left: 4, flexDirection: 'row', alignItems: 'center', gap: 3 },
  gridLikes:   { color: '#FFF', fontSize: 11, fontWeight: '600' },
  deleteAccountBtn:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 16, marginBottom: 8, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#3D1515', backgroundColor: '#1A0808' },
  deleteAccountText: { color: '#FF4444', fontSize: 13, fontWeight: '600' },
});