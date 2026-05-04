/**
 * app/tabs/create.tsx
 * Créer une publication avec upload réel via Cloudinary
 */
import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
  ScrollView, KeyboardAvoidingView, Platform, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { KEYS } from '../../services/api';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

export default function CreateScreen() {
  const [mediaUri,  setMediaUri]  = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [caption,   setCaption]   = useState('');
  const [hashtags,  setHashtags]  = useState('');
  const [isPosting, setIsPosting] = useState(false);

  const router = useRouter();
  const insets = useSafeAreaInsets();

  // ── Choisir depuis la galerie ──────────────────────────────
  const pickFromGallery = async (type: 'image' | 'video') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission refusée', 'Active l\'accès à la galerie dans les paramètres.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: type === 'image'
        ? ImagePicker.MediaTypeOptions.Images
        : ImagePicker.MediaTypeOptions.Videos,
      quality:       0.8,
      allowsEditing: true,
    });

    if (!result.canceled && result.assets[0]) {
      setMediaUri(result.assets[0].uri);
      setMediaType(type);
    }
  };

  // ── Prendre une photo ──────────────────────────────────────
  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission refusée', 'Active l\'accès à la caméra dans les paramètres.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality:       0.8,
      allowsEditing: true,
    });

    if (!result.canceled && result.assets[0]) {
      setMediaUri(result.assets[0].uri);
      setMediaType('image');
    }
  };

  // ── Publier ────────────────────────────────────────────────
  const handlePost = async () => {
    if (!mediaUri) {
      Alert.alert('Erreur', 'Sélectionne une image ou vidéo.');
      return;
    }

    setIsPosting(true);
    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const filename = mediaUri.split('/').pop() ?? 'media';
      const mimeType = mediaType === 'image' ? 'image/jpeg' : 'video/mp4';

      // Extraire les hashtags
      const tags = hashtags
        .split(/[\s,]+/)
        .filter(t => t.startsWith('#'))
        .map(t => t.slice(1))
        .filter(t => t.length > 0);

      // Créer le FormData
      const formData = new FormData();
      formData.append('file',       { uri: mediaUri, name: filename, type: mimeType } as any);
      formData.append('media_type', mediaType);
      formData.append('caption',    caption);
      formData.append('hashtags',   JSON.stringify(tags));

      // Upload vers le backend → Cloudinary
      await axios.post(`${API_URL}/api/posts/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization:  `Bearer ${token}`,
        },
        timeout: 60000, // 60 secondes pour l'upload
      });

      Alert.alert('Publié ! 🎉', 'Ton post est en ligne.', [
        {
          text: 'Voir le feed',
          onPress: () => {
            setMediaUri(null);
            setCaption('');
            setHashtags('');
            router.replace('/tabs/feed');
          }
        }
      ]);
    } catch (err: any) {
      Alert.alert('Erreur', err.response?.data?.detail ?? 'Impossible de publier.');
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Nouvelle publication</Text>
        <TouchableOpacity
          style={[styles.postBtn, (!mediaUri || isPosting) && styles.postBtnDisabled]}
          onPress={handlePost}
          disabled={!mediaUri || isPosting}
        >
          {isPosting
            ? <ActivityIndicator size="small" color="#FFF" />
            : <Text style={styles.postBtnText}>Publier</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">

        {/* Zone média */}
        {mediaUri ? (
          <View style={styles.previewContainer}>
            <Image source={{ uri: mediaUri }} style={styles.previewImage} resizeMode="cover" />
            <TouchableOpacity
              style={styles.removeMedia}
              onPress={() => setMediaUri(null)}
            >
              <Ionicons name="close-circle" size={32} color="#FFF" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.pickArea}>
            {/* Galerie photo */}
            <TouchableOpacity
              style={styles.pickBtn}
              onPress={() => pickFromGallery('image')}
            >
              <Ionicons name="image-outline" size={36} color="#6C63FF" />
              <Text style={styles.pickBtnText}>Photo</Text>
              <Text style={styles.pickBtnSub}>Depuis la galerie</Text>
            </TouchableOpacity>

            <View style={styles.pickDivider} />

            {/* Caméra */}
            <TouchableOpacity
              style={styles.pickBtn}
              onPress={takePhoto}
            >
              <Ionicons name="camera-outline" size={36} color="#6C63FF" />
              <Text style={styles.pickBtnText}>Caméra</Text>
              <Text style={styles.pickBtnSub}>Prendre une photo</Text>
            </TouchableOpacity>

            <View style={styles.pickDivider} />

            {/* Vidéo */}
            <TouchableOpacity
              style={styles.pickBtn}
              onPress={() => pickFromGallery('video')}
            >
              <Ionicons name="videocam-outline" size={36} color="#6C63FF" />
              <Text style={styles.pickBtnText}>Vidéo</Text>
              <Text style={styles.pickBtnSub}>Depuis la galerie</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Légende */}
        <TextInput
          style={styles.captionInput}
          placeholder="Écris une légende..."
          placeholderTextColor="#555"
          value={caption}
          onChangeText={setCaption}
          multiline
          maxLength={2200}
        />
        <Text style={styles.charCount}>{caption.length}/2200</Text>

        {/* Hashtags */}
        <View style={styles.hashtagRow}>
          <Ionicons name="pricetags-outline" size={18} color="#555" />
          <TextInput
            style={styles.hashtagInput}
            placeholder="#hashtag1 #hashtag2..."
            placeholderTextColor="#555"
            value={hashtags}
            onChangeText={setHashtags}
            autoCapitalize="none"
          />
        </View>

        {/* Info upload */}
        {isPosting && (
          <View style={styles.uploadInfo}>
            <ActivityIndicator color="#6C63FF" />
            <Text style={styles.uploadInfoText}>
              Upload en cours... Ne ferme pas l'app
            </Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#0A0A0F' },
  header:           { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#16161E' },
  title:            { fontSize: 18, fontWeight: '800', color: '#FFF' },
  postBtn:          { backgroundColor: '#6C63FF', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  postBtnDisabled:  { opacity: 0.4 },
  postBtnText:      { color: '#FFF', fontWeight: '700', fontSize: 14 },
  form:             { padding: 16, gap: 14 },
  pickArea:         { flexDirection: 'row', height: 180, borderRadius: 16, borderWidth: 2, borderColor: '#2A2A3A', borderStyle: 'dashed', overflow: 'hidden' },
  pickBtn:          { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 6 },
  pickBtnText:      { color: '#FFF', fontWeight: '600', fontSize: 13 },
  pickBtnSub:       { color: '#555', fontSize: 11 },
  pickDivider:      { width: 1, backgroundColor: '#2A2A3A' },
  previewContainer: { borderRadius: 16, overflow: 'hidden', position: 'relative' },
  previewImage:     { width: '100%', height: 300 },
  removeMedia:      { position: 'absolute', top: 8, right: 8 },
  captionInput:     { backgroundColor: '#16161E', borderWidth: 1, borderColor: '#2A2A3A', borderRadius: 12, padding: 14, fontSize: 15, color: '#FFF', minHeight: 80, textAlignVertical: 'top' },
  charCount:        { color: '#555', fontSize: 12, textAlign: 'right', marginTop: -8 },
  hashtagRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#16161E', borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#2A2A3A' },
  hashtagInput:     { flex: 1, paddingVertical: 14, fontSize: 14, color: '#FFF' },
  uploadInfo:       { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#0D0D1A', borderRadius: 10, padding: 14 },
  uploadInfoText:   { color: '#888', fontSize: 13 },
});