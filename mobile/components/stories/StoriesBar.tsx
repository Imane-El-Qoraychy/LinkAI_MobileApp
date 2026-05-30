/**
 * components/stories/StoriesBar.tsx
 * Barre horizontale des stories en haut du feed
 */
import { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import api, { KEYS } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

interface StoryGroup {
  author:     any;
  stories:    any[];
  has_unseen: boolean;
}

export default function StoriesBar() {
  const [groups,    setGroups]    = useState<StoryGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const { user } = useAuthStore();
  const router   = useRouter();

  useEffect(() => {
    loadStories();
  }, []);

  const loadStories = async () => {
    try {
      const { data } = await api.get('/stories/');
      setGroups(data);
    } catch {
      setGroups([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Ajouter une story
  // const handleAddStory = async () => {
  //   const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  //   if (!perm.granted) return;

  //   const result = await ImagePicker.launchImageLibraryAsync({
  //     mediaTypes: ImagePicker.MediaTypeOptions.All,
  //     quality:    0.8,
  //   });

  //   if (result.canceled || !result.assets[0]) return;

  //   const asset    = result.assets[0];
  //   const isVideo  = asset.type === 'video';
  //   const filename = asset.uri.split('/').pop() ?? 'story';
  //   const mimeType = isVideo ? 'video/mp4' : 'image/jpeg';

  //   setUploading(true);
  //   try {
  //     const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
  //     const formData = new FormData();
  //     formData.append('file',       { uri: asset.uri, name: filename, type: mimeType } as any);
  //     formData.append('media_type', isVideo ? 'video' : 'image');

  //     await axios.post(`${API_URL}/api/stories/`, formData, {
  //       headers: {
  //         'Content-Type': 'multipart/form-data',
  //         Authorization:  `Bearer ${token}`,
  //       },
  //       timeout: 30000,
  //     });

  //     await loadStories();
  //   } catch {
  //     // Silently fail
  //   } finally {
  //     setUploading(false);
  //   }
  // };

  const handleAddStory = () => {
    router.push('/stories/create' as any);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color="#6C63FF" size="small" />
      </View>
    );
  }

  // Trouver si j'ai une story
  const myGroup = groups.find(g => g.author?.id === user?.id);

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Ma story — toujours en premier */}
        <TouchableOpacity
          style={styles.storyItem}
          onPress={() => myGroup
            ? router.push(`/stories/${myGroup.author.id}` as any)
            : handleAddStory()
          }
        >
          <View style={[
            styles.avatarRing,
            myGroup ? styles.ringActive : styles.ringEmpty,
          ]}>
            {user?.avatar_url ? (
              <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarLetter}>
                  {user?.display_name?.[0]?.toUpperCase() ?? '?'}
                </Text>
              </View>
            )}

            {/* Bouton + ou loader */}
            <View style={styles.addBtn}>
              {uploading
                ? <ActivityIndicator size={10} color="#FFF" />
                : <Ionicons name="add" size={14} color="#FFF" />
              }
            </View>
          </View>
          <Text style={styles.storyName} numberOfLines={1}>
            {uploading ? 'Envoi...' : 'Ma story'}
          </Text>
        </TouchableOpacity>

        {/* Stories des autres */}
        {groups
          .filter(g => g.author?.id !== user?.id)
          .map((group) => (
            <TouchableOpacity
              key={group.author?.id}
              style={styles.storyItem}
              onPress={() => router.push(`/stories/${group.author.id}` as any)}
            >
              <View style={[
                styles.avatarRing,
                group.has_unseen ? styles.ringUnseen : styles.ringSeen,
              ]}>
                {group.author?.avatar_url ? (
                  <Image
                    source={{ uri: group.author.avatar_url }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarLetter}>
                      {group.author?.display_name?.[0]?.toUpperCase() ?? '?'}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.storyName} numberOfLines={1}>
                {group.author?.display_name ?? group.author?.username}
              </Text>
            </TouchableOpacity>
          ))
        }
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { backgroundColor: '#0A0A0F' },
  loadingContainer: { height: 100, justifyContent: 'center', alignItems: 'center' },
  scroll:           { paddingHorizontal: 12, paddingVertical: 10, gap: 14 },
  storyItem:        { alignItems: 'center', gap: 6, width: 68 },
  avatarRing:       { width: 66, height: 66, borderRadius: 33, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  ringUnseen:       { borderWidth: 2.5, borderColor: '#6C63FF' },
  ringSeen:         { borderWidth: 2.5, borderColor: '#333' },
  ringActive:       { borderWidth: 2.5, borderColor: '#22C55E' },
  ringEmpty:        { borderWidth: 2, borderColor: '#333', borderStyle: 'dashed' },
  avatar:           { width: 58, height: 58, borderRadius: 29 },
  avatarFallback:   { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:     { color: '#6C63FF', fontWeight: '700', fontSize: 22 },
  addBtn:           { position: 'absolute', bottom: 0, right: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#0A0A0F' },
  storyName:        { color: '#CCC', fontSize: 11, textAlign: 'center', width: 68 },
});