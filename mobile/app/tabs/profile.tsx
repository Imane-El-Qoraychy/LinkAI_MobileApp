/**
 * app/tabs/profile.tsx — Profil enrichi
 * Nouvelles fonctionnalités :
 * - Grille / Liste toggle
 * - Stats animées
 * - Bouton settings en haut
 * - Posts avec likes visibles
 * - Section "À propos"
 */
import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, Image, FlatList, TouchableOpacity,
  StyleSheet, RefreshControl, Alert, Dimensions,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { KEYS } from '../../services/api';

const { width: W } = Dimensions.get('window');
const GRID_SIZE    = (W - 3) / 3;
const API_URL      = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

type ViewMode = 'grid' | 'list';

export default function ProfileTab() {
  const { user, logout, updateUser } = useAuthStore();
  const [posts,      setPosts]      = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode,   setViewMode]   = useState<ViewMode>('grid');
  const [statsAnim]                 = useState(new Animated.Value(0));

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const styles = createStyles(colors);
  useFocusEffect(
    useCallback(() => {
      loadMyPosts();
      animateStats();
    }, [user?.id])
  );

  const animateStats = () => {
    statsAnim.setValue(0);
    Animated.spring(statsAnim, {
      toValue:         1,
      useNativeDriver: true,
      tension:         60,
      friction:        8,
    }).start();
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

  const handleAvatarChange = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes:    ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect:        [1, 1],
      quality:       0.8,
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
      Alert.alert('✅', 'Photo de profil mise à jour !');
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour la photo.');
    }
  };

  const handleDeletePost = (postId: string) => {
    Alert.alert('Supprimer', 'Supprimer cette publication ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text:    'Supprimer',
        style:   'destructive',
        onPress: async () => {
          try {
            await api.delete(`/posts/${postId}`);
            setPosts(prev => prev.filter(p => p.id !== postId));
            updateUser({ posts_count: Math.max(0, (user?.posts_count ?? 1) - 1) });
          } catch {
            Alert.alert('Erreur', 'Impossible de supprimer ce post.');
          }
        },
      },
    ]);
  };

  if (!user) return null;

  const Header = () => (
    <View>
      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.username}>@{user.username}</Text>
        <TouchableOpacity
          onPress={() => router.push('/settings' as any)}
          style={styles.settingsBtn}
        >
          <Ionicons name="settings-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Infos profil */}
      <View style={styles.profileRow}>
        {/* Avatar cliquable */}
        <TouchableOpacity
          onPress={handleAvatarChange}
          style={styles.avatarContainer}
        >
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
            <Ionicons name="camera" size={12} color="#FFF" />
          </View>
        </TouchableOpacity>

        {/* Stats animées */}
        <Animated.View
          style={[styles.stats, { opacity: statsAnim, transform: [{ scale: statsAnim }] }]}
        >
          {[
            { label: 'Posts',        value: posts.length,            action: null },
            { label: 'Abonnés',      value: user.followers_count,    action: () => router.push(`/followers/${user.id}?type=followers` as any) },
            { label: 'Abonnements',  value: user.following_count,    action: () => router.push(`/followers/${user.id}?type=following` as any) },
          ].map(({ label, value, action }) => (
            <TouchableOpacity
              key={label}
              style={styles.stat}
              onPress={action ?? undefined}
              disabled={!action}
            >
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </Animated.View>
      </View>

      {/* Bio */}
      <View style={styles.bioSection}>
        <Text style={styles.displayName}>{user.display_name}</Text>
        {user.bio ? (
          <Text style={styles.bio}>{user.bio}</Text>
        ) : (
          <TouchableOpacity onPress={() => router.push('/profile/edit' as any)}>
            <Text style={styles.addBio}>+ Ajouter une bio</Text>
          </TouchableOpacity>
        )}
        {user.is_private && (
          <View style={styles.privateBadge}>
            <Ionicons name="lock-closed" size={11} color={colors.textMuted} />
            <Text style={styles.privateBadgeText}>Compte privé</Text>
          </View>
        )}
      </View>

      {/* Boutons d'action */}
      <View style={styles.actionBtns}>
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => router.push('/profile/edit' as any)}
        >
          <Text style={styles.editBtnText}>Modifier le profil</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.shareProfileBtn}
          onPress={() => router.push('/settings/qrcode' as any)}
        >
          <Ionicons name="qr-code-outline" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* Toggle vue grille / liste */}
      <View style={styles.viewToggle}>
        <View style={styles.divider} />
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'grid' && styles.toggleBtnActive]}
          onPress={() => setViewMode('grid')}
        >
          <Ionicons
            name="grid-outline"
            size={22}
            color={viewMode === 'grid' ? '#FFF' : '#555'}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
          onPress={() => setViewMode('list')}
        >
          <Ionicons
            name="list-outline"
            size={24}
            color={viewMode === 'list' ? '#FFF' : '#555'}
          />
        </TouchableOpacity>
        <View style={styles.divider} />
      </View>
    </View>
  );

  // ── Rendu grille ──────────────────────────────────────────
  const renderGrid = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.gridItem}
      onPress={() => router.push(`/post/${item.id}` as any)}
      onLongPress={() => handleDeletePost(item.id)}
      delayLongPress={600}
      activeOpacity={0.85}
    >
      <Image
          source={{
            uri: item.media_type === 'video'
              ? item.thumbnail_url
              : item.media_url
          }}
          style={styles.gridImage}
      />
              {item.media_type === 'video' && (
        <View style={styles.videoIndicator}>
          <Ionicons name="play" size={12} color="#FFF" />
        </View>
      )}
      <View style={styles.gridOverlay}>
        <Ionicons name="heart" size={11} color="#FFF" />
        <Text style={styles.gridLikes}>{item.likes_count}</Text>
      </View>
    </TouchableOpacity>
  );

  // ── Rendu liste ───────────────────────────────────────────
  const renderList = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={() => router.push(`/post/${item.id}` as any)}
    >
      <Image
        source={{
          uri: item.media_type === 'video'
            ? item.thumbnail_url
            : item.media_url
        }}
        style={styles.listImage}
      />
      <View style={styles.listInfo}>
        {item.caption ? (
          <Text style={styles.listCaption} numberOfLines={2}>{item.caption}</Text>
        ) : (
          <Text style={styles.listNoCaption}>Pas de légende</Text>
        )}
        <View style={styles.listStats}>
          <View style={styles.listStat}>
            <Ionicons name="heart-outline" size={14} color="#888" />
            <Text style={styles.listStatText}>{item.likes_count}</Text>
          </View>
          <View style={styles.listStat}>
            <Ionicons name="chatbubble-outline" size={14} color="#888" />
            <Text style={styles.listStatText}>{item.comments_count}</Text>
          </View>
          <Text style={styles.listDate}>
            {new Date(item.created_at).toLocaleDateString('fr-FR')}
          </Text>
        </View>
      </View>
      <TouchableOpacity
        onPress={() => handleDeletePost(item.id)}
        style={styles.listDelete}
      >
        <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={item => item.id}
        numColumns={viewMode === 'grid' ? 3 : 1}
        key={viewMode}
        ListHeaderComponent={Header}
        renderItem={viewMode === 'grid' ? renderGrid : renderList}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#6C63FF"
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="images-outline" size={48} color="#2A2A3A" />
            <Text style={styles.emptyTitle}>Aucune publication</Text>
            <TouchableOpacity
              style={styles.createPostBtn}
              onPress={() => router.push('/tabs/create' as any)}
            >
              <Text style={styles.createPostBtnText}>Créer un post</Text>
            </TouchableOpacity>
          </View>
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingBottom: 10,
    },

    username: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
    },

    settingsBtn: {
      padding: 4,
    },

    profileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },

    avatarContainer: {
      position: 'relative',
    },

    avatar: {
      width: 82,
      height: 82,
      borderRadius: 41,
      borderWidth: 3,
      borderColor: colors.primary,
    },

    avatarFallback: {
      backgroundColor: colors.surface,
      justifyContent: 'center',
      alignItems: 'center',
    },

    avatarLetter: {
      fontSize: 30,
      fontWeight: '700',
      color: colors.primary,
    },

    cameraIcon: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      backgroundColor: colors.primary,
      borderRadius: 12,
      padding: 5,
      borderWidth: 2,
      borderColor: colors.background,
    },

    stats: {
      flex: 1,
      flexDirection: 'row',
      justifyContent: 'space-around',
      marginLeft: 16,
    },

    stat: {
      alignItems: 'center',
    },

    statValue: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.text,
    },

    statLabel: {
      fontSize: 11,
      color: colors.textMuted,
      marginTop: 2,
    },

    bioSection: {
      paddingHorizontal: 16,
      paddingBottom: 12,
      gap: 4,
    },

    displayName: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },

    bio: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
    },

    addBio: {
      fontSize: 14,
      color: colors.primary,
    },

    privateBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 4,
    },

    privateBadgeText: {
      color: colors.textMuted,
      fontSize: 12,
    },

    actionBtns: {
      flexDirection: 'row',
      paddingHorizontal: 16,
      marginBottom: 14,
      gap: 8,
    },

    editBtn: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },

    editBtnText: {
      color: colors.text,
      fontWeight: '600',
      fontSize: 14,
    },

    shareProfileBtn: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },

    viewToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    divider: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },

    toggleBtn: {
      padding: 12,
    },

    toggleBtnActive: {
      borderBottomWidth: 2,
      borderBottomColor: colors.primary,
    },

    gridItem: {
      width: GRID_SIZE,
      height: GRID_SIZE,
      margin: 0.5,
      position: 'relative',
      backgroundColor: colors.surface,
    },

    gridImage: {
      width: '100%',
      height: '100%',
    },

    videoIndicator: {
      position: 'absolute',
      top: 6,
      right: 6,
    },

    gridOverlay: {
      position: 'absolute',
      bottom: 4,
      left: 4,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },

    gridLikes: {
      color: '#FFF',
      fontSize: 11,
      fontWeight: '600',
    },

    listItem: {
      flexDirection: 'row',
      padding: 12,
      gap: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    listImage: {
      width: 72,
      height: 72,
      borderRadius: 8,
      backgroundColor: colors.surface,
    },

    listInfo: {
      flex: 1,
      justifyContent: 'space-between',
    },

    listCaption: {
      color: colors.text,
      fontSize: 14,
      lineHeight: 20,
    },

    listNoCaption: {
      color: colors.textMuted,
      fontSize: 14,
      fontStyle: 'italic',
    },

    listStats: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 6,
    },

    listStat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },

    listStatText: {
      color: colors.textMuted,
      fontSize: 13,
    },

    listDate: {
      color: colors.textMuted,
      fontSize: 12,
      marginLeft: 'auto',
    },

    listDelete: {
      padding: 8,
      justifyContent: 'center',
    },

    empty: {
      alignItems: 'center',
      paddingTop: 40,
      gap: 12,
    },

    emptyTitle: {
      color: colors.textMuted,
      fontSize: 16,
    },

    createPostBtn: {
      backgroundColor: colors.primary,
      borderRadius: 12,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },

    createPostBtnText: {
      color: '#FFF',
      fontWeight: '700',
    },
  });