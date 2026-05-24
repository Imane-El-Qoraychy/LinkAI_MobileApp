/**
 * app/followers/[id].tsx
 * Liste des abonnés ou abonnements
 */
import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';

export default function FollowersScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type: string }>();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: colors.background },
  header:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  title:         { fontSize: 18, fontWeight: '700', color: colors.text },
  userItem:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  avatar:        { width: 46, height: 46, borderRadius: 23 },
  avatarFallback:{ backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  avatarLetter:  { color: colors.primary, fontWeight: '700', fontSize: 18 },
  info:          { flex: 1 },
  displayName:   { color: colors.text, fontWeight: '600', fontSize: 15 },
  username:      { color: colors.textMuted, fontSize: 13 },
  separator:     { height: 1, backgroundColor: colors.surface },
  empty:         { alignItems: 'center', paddingTop: 40 },
  emptyText:     { color: colors.textMuted, fontSize: 14 },
});
  const [users,     setUsers]     = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isFollowers = type === 'followers';
  const title       = isFollowers ? 'Abonnés' : 'Abonnements';

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      const endpoint = isFollowers
        ? `/users/${id}/followers`
        : `/users/${id}/following`;
      const { data } = await api.get(endpoint);
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderUser = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => router.push(`/profile/${item.id}` as any)}
    >
      {item.avatar_url ? (
        <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.avatarFallback]}>
          <Text style={styles.avatarLetter}>
            {item.display_name?.[0]?.toUpperCase() ?? '?'}
          </Text>
        </View>
      )}
      <View style={styles.info}>
        <Text style={styles.displayName}>{item.display_name}</Text>
        <Text style={styles.username}>@{item.username}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={colors.text}/>
        </TouchableOpacity>
        <Text style={styles.title}>{title}</Text>
        <View style={{ width: 34 }} />
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={users}
          keyExtractor={item => item.id}
          renderItem={renderUser}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Aucun {title.toLowerCase()}</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

// 