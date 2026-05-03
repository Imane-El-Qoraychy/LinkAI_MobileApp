/**
 * app/tabs/explore.tsx
 * Recherche d'utilisateurs
 */
import { useState, useCallback } from 'react';
import {
  View, Text, TextInput, FlatList,
  TouchableOpacity, StyleSheet, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';

interface User {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string;
  followers_count: number;
  is_private: boolean;
}

export default function ExploreScreen() {
  const [query,     setQuery]     = useState('');
  const [results,   setResults]   = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searched,  setSearched]  = useState(false);

  const router = useRouter();
  const insets = useSafeAreaInsets();

  const handleSearch = useCallback(async (text: string) => {
    setQuery(text);

    if (text.trim().length < 1) {
      setResults([]);
      setSearched(false);
      return;
    }

    setIsLoading(true);
    setSearched(true);

    try {
      const { data } = await api.get(`/users/search?q=${encodeURIComponent(text.trim())}`);
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const renderUser = ({ item }: { item: User }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => router.push(`/profile/${item.id}` as any)}
      activeOpacity={0.7}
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

      <View style={styles.userInfo}>
        <View style={styles.nameRow}>
          <Text style={styles.displayName}>{item.display_name}</Text>
          {item.is_private && (
            <Ionicons name="lock-closed" size={12} color="#555" style={{ marginLeft: 4 }} />
          )}
        </View>
        <Text style={styles.username}>@{item.username}</Text>
        {item.bio ? <Text style={styles.bio} numberOfLines={1}>{item.bio}</Text> : null}
      </View>

      <Text style={styles.followers}>{item.followers_count} abonnés</Text>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Rechercher</Text>
      </View>

      {/* Barre de recherche */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color="#555" />
        <TextInput
          style={styles.searchInput}
          placeholder="Pseudonyme ou nom..."
          placeholderTextColor="#555"
          value={query}
          onChangeText={handleSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {isLoading && <ActivityIndicator size="small" color="#6C63FF" />}
        {query.length > 0 && !isLoading && (
          <TouchableOpacity onPress={() => { setQuery(''); setResults([]); setSearched(false); }}>
            <Ionicons name="close-circle" size={18} color="#555" />
          </TouchableOpacity>
        )}
      </View>

      {/* Résultats */}
      <FlatList
        data={results}
        keyExtractor={item => item.id}
        renderItem={renderUser}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          searched && !isLoading ? (
            <View style={styles.empty}>
              <Ionicons name="person-outline" size={48} color="#2A2A3A" />
              <Text style={styles.emptyText}>Aucun résultat pour "{query}"</Text>
            </View>
          ) : !searched ? (
            <View style={styles.empty}>
              <Ionicons name="search-outline" size={48} color="#2A2A3A" />
              <Text style={styles.emptyText}>Recherche par pseudonyme ou nom</Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#0A0A0F' },
  header:       { paddingHorizontal: 16, paddingVertical: 12 },
  title:        { fontSize: 24, fontWeight: '800', color: '#FFF' },
  searchBar:    { flexDirection: 'row', alignItems: 'center', backgroundColor: '#16161E', borderRadius: 12, marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, gap: 8, borderWidth: 1, borderColor: '#2A2A3A' },
  searchInput:  { flex: 1, paddingVertical: 14, fontSize: 15, color: '#FFF' },
  userItem:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  avatar:       { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { color: '#6C63FF', fontWeight: '700', fontSize: 18 },
  userInfo:     { flex: 1 },
  nameRow:      { flexDirection: 'row', alignItems: 'center' },
  displayName:  { fontSize: 15, fontWeight: '600', color: '#FFF' },
  username:     { fontSize: 13, color: '#555', marginTop: 2 },
  bio:          { fontSize: 12, color: '#444', marginTop: 2 },
  followers:    { fontSize: 12, color: '#555' },
  separator:    { height: 1, backgroundColor: '#16161E' },
  empty:        { alignItems: 'center', paddingTop: 60, gap: 12 },
  emptyText:    { fontSize: 14, color: '#555', textAlign: 'center' },
});