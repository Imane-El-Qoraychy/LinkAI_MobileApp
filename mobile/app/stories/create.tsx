/**
 * app/stories/create.tsx
 * Créateur de stories avec texte, couleurs, stickers
 */
import { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Image, Dimensions, Alert,
  ActivityIndicator, ScrollView, Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { KEYS } from '../../services/api';

import { useKeyboardOffset } from '../../hooks/useKeyboardOffset';

const { width: W, height: H } = Dimensions.get('window');
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

const TEXT_COLORS = [
  '#FFFFFF', '#000000', '#FF4D6D', '#6C63FF',
  '#22C55E', '#F59E0B', '#06B6D4', '#EC4899',
];

const STICKERS = ['🔥', '❤️', '😂', '🎉', '✨', '💜', '🌟', '👏', '🙌', '💯'];

const TEXT_POSITIONS = [
  { key: 'top',    label: 'Haut' },
  { key: 'center', label: 'Centre' },
  { key: 'bottom', label: 'Bas' },
];

export default function CreateStoryScreen() {
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  const [mediaUri,       setMediaUri]       = useState<string | null>(null);
  const [mediaType,      setMediaType]      = useState<'image' | 'video'>('image');
  const [caption,        setCaption]        = useState('');
  const [textOverlay,    setTextOverlay]    = useState('');
  const [textColor,      setTextColor]      = useState('#FFFFFF');
  const [textPosition,   setTextPosition]   = useState('center');
  const [selectedSticker, setSelectedSticker] = useState('');
  const [showTextEditor, setShowTextEditor] = useState(false);
  const [showStickers,   setShowStickers]   = useState(false);
  const [isUploading,    setIsUploading]    = useState(false);

  const keyboardOffset = useKeyboardOffset();

  const pickMedia = async (type: 'image' | 'video') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: type === 'image'
        ? ImagePicker.MediaTypeOptions.Images
        : ImagePicker.MediaTypeOptions.Videos,
      quality:       0.8,
      allowsEditing: true,
      aspect:        [9, 16],
    });

    if (!result.canceled && result.assets[0]) {
      setMediaUri(result.assets[0].uri);
      setMediaType(type);
    }
  };

  const takePhoto = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;

    const result = await ImagePicker.launchCameraAsync({
      quality:       0.8,
      allowsEditing: true,
      aspect:        [9, 16],
    });

    if (!result.canceled && result.assets[0]) {
      setMediaUri(result.assets[0].uri);
      setMediaType('image');
    }
  };

  const handlePublish = async () => {
    if (!mediaUri) return;
    setIsUploading(true);

    try {
      const token    = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
      const filename = mediaUri.split('/').pop() ?? 'story';
      const mimeType = mediaType === 'video' ? 'video/mp4' : 'image/jpeg';

      const formData = new FormData();
      formData.append('file',          { uri: mediaUri, name: filename, type: mimeType } as any);
      formData.append('media_type',    mediaType);
      formData.append('caption',       caption);
      formData.append('text_overlay',  textOverlay + (selectedSticker ? ` ${selectedSticker}` : ''));
      formData.append('text_color',    textColor);
      formData.append('text_position', textPosition);

      await axios.post(`${API_URL}/api/stories/`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization:  `Bearer ${token}`,
        },
        timeout: 30000,
      });

      router.replace('/tabs/feed' as any);
    } catch {
      Alert.alert('Erreur', 'Impossible de publier la story.');
    } finally {
      setIsUploading(false);
    }
  };

  // ── Sélection du média ────────────────────────────────────
  if (!mediaUri) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
            <Ionicons name="close" size={26} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Nouvelle story</Text>
          <View style={{ width: 42 }} />
        </View>

        <View style={styles.pickArea}>
          <TouchableOpacity style={styles.pickBtn} onPress={takePhoto}>
            <View style={styles.pickIcon}>
              <Ionicons name="camera" size={36} color="#6C63FF" />
            </View>
            <Text style={styles.pickLabel}>Caméra</Text>
            <Text style={styles.pickSub}>Prendre une photo</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.pickBtn} onPress={() => pickMedia('image')}>
            <View style={styles.pickIcon}>
              <Ionicons name="image" size={36} color="#6C63FF" />
            </View>
            <Text style={styles.pickLabel}>Galerie</Text>
            <Text style={styles.pickSub}>Choisir une photo</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.pickBtn} onPress={() => pickMedia('video')}>
            <View style={styles.pickIcon}>
              <Ionicons name="videocam" size={36} color="#6C63FF" />
            </View>
            <Text style={styles.pickLabel}>Vidéo</Text>
            <Text style={styles.pickSub}>Choisir une vidéo</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ── Éditeur ───────────────────────────────────────────────
  return (
    <View style={styles.container}>

      {/* Preview plein écran */}
      <Image
        source={{ uri: mediaUri }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Overlay gradient */}
      <View style={styles.editorGradientTop}    pointerEvents="none" />
      <View style={styles.editorGradientBottom} pointerEvents="none" />

      {/* Texte overlay preview */}
      {(textOverlay || selectedSticker) && (
        <View style={[
          styles.textOverlayPreview,
          textPosition === 'top'    && { top:    '15%' },
          textPosition === 'center' && { top:    '45%' },
          textPosition === 'bottom' && { bottom: '25%' },
        ]}>
          <Text style={[styles.textOverlayText, { color: textColor }]}>
            {textOverlay} {selectedSticker}
          </Text>
        </View>
      )}

      {/* Header */}
      <View style={[styles.editorHeader, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity
          style={styles.headerBtn}
          onPress={() => setMediaUri(null)}
        >
          <Ionicons name="chevron-back" size={26} color="#FFF" />
        </TouchableOpacity>

        <View style={styles.editorTools}>
          {/* Texte */}
          <TouchableOpacity
            style={[styles.toolBtn, showTextEditor && styles.toolBtnActive]}
            onPress={() => { setShowTextEditor(true); setShowStickers(false); }}
          >
            <Ionicons name="text" size={22} color="#FFF" />
          </TouchableOpacity>

          {/* Stickers */}
          <TouchableOpacity
            style={[styles.toolBtn, showStickers && styles.toolBtnActive]}
            onPress={() => { setShowStickers(true); setShowTextEditor(false); }}
          >
            <Text style={{ fontSize: 20 }}>😊</Text>
          </TouchableOpacity>
        </View>

        {/* Publier */}
        <TouchableOpacity
          style={styles.publishBtn}
          onPress={handlePublish}
          disabled={isUploading}
        >
          {isUploading ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Text style={styles.publishBtnText}>Publier</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Caption en bas */}
      <View style={[styles.captionArea, { paddingBottom: insets.bottom + 16 },
        { bottom: keyboardOffset > 0 ? keyboardOffset + 8 : insets.bottom + 16 }
      ]}>
        <TextInput
          style={styles.captionInput}
          placeholder="Ajoute une description..."
          placeholderTextColor="rgba(255,255,255,0.5)"
          value={caption}
          onChangeText={setCaption}
          maxLength={150}
        />
      </View>

      {/* Éditeur de texte */}
      {showTextEditor && (
        <View style={styles.textEditorPanel}>
          <View style={styles.textEditorHeader}>
            <Text style={styles.panelTitle}>Texte sur la story</Text>
            <TouchableOpacity onPress={() => setShowTextEditor(false)}>
              <Ionicons name="checkmark-circle" size={28} color="#6C63FF" />
            </TouchableOpacity>
          </View>

          {/* Input texte */}
          <TextInput
            style={[styles.textOverlayInput, { color: textColor }]}
            placeholder="Écris quelque chose..."
            placeholderTextColor="rgba(255,255,255,0.4)"
            value={textOverlay}
            onChangeText={setTextOverlay}
            maxLength={80}
            autoFocus
          />

          {/* Couleurs */}
          <View style={styles.colorPicker}>
            {TEXT_COLORS.map(color => (
              <TouchableOpacity
                key={color}
                style={[
                  styles.colorDot,
                  { backgroundColor: color },
                  textColor === color && styles.colorDotActive,
                ]}
                onPress={() => setTextColor(color)}
              />
            ))}
          </View>

          {/* Position */}
          <View style={styles.positionPicker}>
            {TEXT_POSITIONS.map(pos => (
              <TouchableOpacity
                key={pos.key}
                style={[
                  styles.posBtn,
                  textPosition === pos.key && styles.posBtnActive,
                ]}
                onPress={() => setTextPosition(pos.key)}
              >
                <Text style={[
                  styles.posBtnText,
                  textPosition === pos.key && { color: '#FFF' },
                ]}>
                  {pos.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}

      {/* Stickers */}
      {showStickers && (
        <View style={styles.stickersPanel}>
          <View style={styles.textEditorHeader}>
            <Text style={styles.panelTitle}>Stickers</Text>
            <TouchableOpacity onPress={() => setShowStickers(false)}>
              <Ionicons name="checkmark-circle" size={28} color="#6C63FF" />
            </TouchableOpacity>
          </View>
          <View style={styles.stickersGrid}>
            {STICKERS.map(sticker => (
              <TouchableOpacity
                key={sticker}
                style={[
                  styles.stickerItem,
                  selectedSticker === sticker && styles.stickerItemActive,
                ]}
                onPress={() =>
                  setSelectedSticker(
                    selectedSticker === sticker ? '' : sticker
                  )
                }
              >
                <Text style={styles.stickerEmoji}>{sticker}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container:            { flex: 1, backgroundColor: '#000' },
  header:               { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#16161E', backgroundColor: '#0A0A0F' },
  headerTitle:          { color: '#FFF', fontSize: 18, fontWeight: '700' },
  headerBtn:            { padding: 8 },
  pickArea:             { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 16 },
  pickBtn:              { alignItems: 'center', gap: 10 },
  pickIcon:             { width: 80, height: 80, borderRadius: 40, backgroundColor: '#16161E', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#2A2A3A' },
  pickLabel:            { color: '#FFF', fontWeight: '600', fontSize: 14 },
  pickSub:              { color: '#555', fontSize: 12 },
  editorGradientTop:    { position: 'absolute', top: 0, left: 0, right: 0, height: 150, backgroundColor: 'rgba(0,0,0,0.4)' },
  editorGradientBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 200, backgroundColor: 'rgba(0,0,0,0.5)' },
  textOverlayPreview:   { position: 'absolute', left: 20, right: 20, alignItems: 'center', zIndex: 5 },
  textOverlayText:      { fontSize: 24, fontWeight: '800', textAlign: 'center', textShadowColor: '#000', textShadowRadius: 8 },
  editorHeader:         { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 10, zIndex: 10 },
  editorTools:          { flexDirection: 'row', gap: 8 },
  toolBtn:              { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  toolBtnActive:        { backgroundColor: 'rgba(108,99,255,0.6)', borderColor: '#6C63FF' },
  publishBtn:           { backgroundColor: '#6C63FF', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8 },
  publishBtnText:       { color: '#FFF', fontWeight: '700', fontSize: 14 },
  captionArea:          { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 10, zIndex: 5 },
  captionInput:         { borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, color: '#FFF', fontSize: 14, backgroundColor: 'rgba(0,0,0,0.4)' },
  textEditorPanel:      { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: '#2A2A3A', zIndex: 20 },
  textEditorHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle:           { color: '#FFF', fontSize: 16, fontWeight: '700' },
  textOverlayInput:     { backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 12, fontSize: 18, fontWeight: '600', textAlign: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  colorPicker:          { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  colorDot:             { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  colorDotActive:       { borderWidth: 3, borderColor: '#FFF', transform: [{ scale: 1.2 }] },
  positionPicker:       { flexDirection: 'row', gap: 8 },
  posBtn:               { flex: 1, paddingVertical: 8, borderRadius: 10, backgroundColor: '#16161E', alignItems: 'center', borderWidth: 1, borderColor: '#2A2A3A' },
  posBtnActive:         { backgroundColor: '#6C63FF', borderColor: '#6C63FF' },
  posBtnText:           { color: '#555', fontSize: 13, fontWeight: '600' },
  stickersPanel:        { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 16, gap: 12, borderWidth: 1, borderColor: '#2A2A3A', zIndex: 20 },
  stickersGrid:         { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  stickerItem:          { width: 52, height: 52, borderRadius: 26, justifyContent: 'center', alignItems: 'center', backgroundColor: '#16161E' },
  stickerItemActive:    { backgroundColor: 'rgba(108,99,255,0.3)', borderWidth: 2, borderColor: '#6C63FF' },
  stickerEmoji:         { fontSize: 28 },
});