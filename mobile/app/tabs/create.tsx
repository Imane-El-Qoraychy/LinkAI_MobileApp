/**
 * app/tabs/create.tsx
 * Créer une nouvelle publication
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
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function CreateScreen() {
  const [mediaUrl,  setMediaUrl]  = useState('');
  const [mediaType, setMediaType] = useState<'image'|'video'>('image');
  const [caption,   setCaption]   = useState('');
  const [hashtags,  setHashtags]  = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [preview,   setPreview]   = useState(false);

  const router  = useRouter();
  const insets  = useSafeAreaInsets();
  const { user } = useAuthStore();

  const handlePost = async () => {
    if (!mediaUrl.trim()) {
      Alert.alert('Erreur', 'Ajoute une URL d\'image ou vidéo.');
      return;
    }

    setIsPosting(true);
    try {
      // Extraire les hashtags du texte
      const tags = hashtags
        .split(/[\s,]+/)
        .filter(t => t.startsWith('#'))
        .map(t => t.slice(1))
        .filter(t => t.length > 0);

      await api.post('/posts/', {
        media_type: mediaType,
        media_url:  mediaUrl.trim(),
        caption:    caption,
        hashtags:   tags,
      });

      Alert.alert('Publié ! 🎉', 'Ton post est en ligne.', [
        {
          text: 'Voir le feed',
          onPress: () => {
            // Réinitialiser le formulaire
            setMediaUrl('');
            setCaption('');
            setHashtags('');
            setPreview(false);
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
          style={[styles.postBtn, (!mediaUrl || isPosting) && styles.postBtnDisabled]}
          onPress={handlePost}
          disabled={!mediaUrl || isPosting}
        >
          {isPosting
            ? <ActivityIndicator size="small" color="#FFF" />
            : <Text style={styles.postBtnText}>Publier</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
      >
        {/* Type de média */}
        <View style={styles.typeRow}>
          {(['image', 'video'] as const).map(type => (
            <TouchableOpacity
              key={type}
              style={[styles.typeBtn, mediaType === type && styles.typeBtnActive]}
              onPress={() => setMediaType(type)}
            >
              <Ionicons
                name={type === 'image' ? 'image-outline' : 'videocam-outline'}
                size={18}
                color={mediaType === type ? '#FFF' : '#555'}
              />
              <Text style={[styles.typeBtnText, mediaType === type && styles.typeBtnTextActive]}>
                {type === 'image' ? 'Image' : 'Vidéo'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* URL du média */}
        <View style={styles.urlRow}>
          <TextInput
            style={styles.urlInput}
            placeholder="URL de l'image ou vidéo..."
            placeholderTextColor="#555"
            value={mediaUrl}
            onChangeText={(v) => { setMediaUrl(v); setPreview(false); }}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity
            style={styles.previewBtn}
            onPress={() => setPreview(true)}
            disabled={!mediaUrl}
          >
            <Text style={styles.previewBtnText}>Aperçu</Text>
          </TouchableOpacity>
        </View>

        {/* Aperçu de l'image */}
        {preview && mediaUrl ? (
          <Image
            source={{ uri: mediaUrl }}
            style={styles.previewImage}
            resizeMode="cover"
            onError={() => {
              setPreview(false);
              Alert.alert('Erreur', 'URL invalide ou image inaccessible.');
            }}
          />
        ) : (
          <View style={styles.previewPlaceholder}>
            <Ionicons name="image-outline" size={48} color="#2A2A3A" />
            <Text style={styles.previewPlaceholderText}>
              Entre une URL puis clique "Aperçu"
            </Text>
            <Text style={styles.previewExample}>
              Exemple : https://picsum.photos/400/400
            </Text>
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

        {/* Astuce */}
        <View style={styles.tip}>
          <Ionicons name="information-circle-outline" size={16} color="#6C63FF" />
          <Text style={styles.tipText}>
            Pour l'instant, entre l'URL directe de l'image.
            Bientôt : upload depuis ta galerie !
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:              { flex: 1, backgroundColor: '#0A0A0F' },
  header:                 { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#16161E' },
  title:                  { fontSize: 18, fontWeight: '800', color: '#FFF' },
  postBtn:                { backgroundColor: '#6C63FF', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  postBtnDisabled:        { opacity: 0.4 },
  postBtnText:            { color: '#FFF', fontWeight: '700', fontSize: 14 },
  form:                   { padding: 16, gap: 12 },
  typeRow:                { flexDirection: 'row', gap: 8 },
  typeBtn:                { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: '#16161E', borderWidth: 1, borderColor: '#2A2A3A' },
  typeBtnActive:          { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  typeBtnText:            { color: '#555', fontSize: 14 },
  typeBtnTextActive:      { color: '#FFF' },
  urlRow:                 { flexDirection: 'row', gap: 8 },
  urlInput:               { flex: 1, backgroundColor: '#16161E', borderWidth: 1, borderColor: '#2A2A3A', borderRadius: 12, padding: 14, fontSize: 14, color: '#FFF' },
  previewBtn:             { backgroundColor: '#16161E', borderWidth: 1, borderColor: '#6C63FF', borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center' },
  previewBtnText:         { color: '#6C63FF', fontWeight: '600', fontSize: 13 },
  previewImage:           { width: '100%', height: 300, borderRadius: 12, backgroundColor: '#16161E' },
  previewPlaceholder:     { width: '100%', height: 200, borderRadius: 12, backgroundColor: '#16161E', justifyContent: 'center', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: '#2A2A3A', borderStyle: 'dashed' },
  previewPlaceholderText: { color: '#555', fontSize: 14 },
  previewExample:         { color: '#333', fontSize: 12 },
  captionInput:           { backgroundColor: '#16161E', borderWidth: 1, borderColor: '#2A2A3A', borderRadius: 12, padding: 14, fontSize: 15, color: '#FFF', minHeight: 80, textAlignVertical: 'top' },
  charCount:              { color: '#555', fontSize: 12, textAlign: 'right', marginTop: -8 },
  hashtagRow:             { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#16161E', borderRadius: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: '#2A2A3A' },
  hashtagInput:           { flex: 1, paddingVertical: 14, fontSize: 14, color: '#FFF' },
  tip:                    { flexDirection: 'row', gap: 8, backgroundColor: '#0D0D1A', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#1A1A3A' },
  tipText:                { flex: 1, color: '#666', fontSize: 12, lineHeight: 18 },
});