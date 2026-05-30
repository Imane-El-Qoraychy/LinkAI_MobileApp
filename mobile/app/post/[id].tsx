/**
 * app/post/[id].tsx
 * Détail d'un post avec commentaires
 */
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Image, KeyboardAvoidingView,
  Platform, ActivityIndicator, Alert, Animated,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useFeedStore } from '../../store/feedStore';
import { useKeyboardOffset } from '../../hooks/useKeyboardOffset';

// ── Composant vidéo isolé — jamais remounté ───────────────
interface VideoPlayerProps {
  uri: string;
}

function VideoPlayer({ uri }: VideoPlayerProps) {
  const videoRef      = useRef<Video>(null);
  const isPlayingRef  = useRef(false);
  const isMutedRef    = useRef(false);
  const controlsOpacity = useRef(new Animated.Value(0)).current;

  const [localPlaying, setLocalPlaying] = useState(false);
  const [localMuted,   setLocalMuted]   = useState(false);
  const [isLoaded,     setIsLoaded]     = useState(false);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showControlsBriefly = () => {
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    Animated.timing(controlsOpacity, {
      toValue: 1, duration: 150, useNativeDriver: true,
    }).start();
    controlsTimer.current = setTimeout(() => {
      Animated.timing(controlsOpacity, {
        toValue: 0, duration: 400, useNativeDriver: true,
      }).start();
    }, 2000);
  };

  const handleVideoTap = async () => {
    if (!videoRef.current || !isLoaded) return;
    showControlsBriefly();
    try {
      if (isPlayingRef.current) {
        await videoRef.current.pauseAsync();
      } else {
        await videoRef.current.playAsync();
      }
    } catch {}
  };

  const handleMute = async () => {
    if (!videoRef.current) return;
    const next = !isMutedRef.current;
    isMutedRef.current = next;
    setLocalMuted(next);
    showControlsBriefly();
    try {
      await videoRef.current.setIsMutedAsync(next);
    } catch {}
  };

  return (
    <View style={vpStyles.wrapper}>
      <Video
        ref={videoRef}
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        resizeMode={ResizeMode.COVER}
        isLooping
        isMuted={false}
        shouldPlay={false}           // jamais changé → pas de relance
        useNativeControls={false}
        onReadyForDisplay={() => {
          // Lance la vidéo une seule fois quand prête
          videoRef.current?.playAsync().catch(() => {});
        }}
        onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
          if (!status.isLoaded) return;
          if (!isLoaded) setIsLoaded(true);
          if (status.isPlaying !== isPlayingRef.current) {
            isPlayingRef.current = status.isPlaying;
            setLocalPlaying(status.isPlaying);
          }
        }}
      />

      {/* Overlay contrôles */}
      <Animated.View style={[vpStyles.controls, { opacity: controlsOpacity }]}>
        {/* Zone tap play/pause */}
        <TouchableOpacity
          style={vpStyles.playArea}
          onPress={handleVideoTap}
          activeOpacity={1}
        >
          {!localPlaying && isLoaded && (
            <View style={vpStyles.playBtn}>
              <Ionicons name="play" size={28} color="#FFF" style={{ marginLeft: 3 }} />
            </View>
          )}
        </TouchableOpacity>

        {/* Bouton son bas droite */}
        <TouchableOpacity style={vpStyles.muteBtn} onPress={handleMute}>
          <Ionicons
            name={localMuted ? 'volume-mute' : 'volume-high'}
            size={15}
            color="#FFF"
          />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const vpStyles = StyleSheet.create({
  wrapper:   { width: '100%', aspectRatio: 1, backgroundColor: '#000' },
  controls:  { ...StyleSheet.absoluteFillObject },
  playArea:  { flex: 1, justifyContent: 'center', alignItems: 'center' },
  playBtn:   {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center', alignItems: 'center',
  },
  muteBtn:   {
    position: 'absolute', bottom: 12, right: 12,
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
});

// ── Écran principal ───────────────────────────────────────
export default function PostDetailScreen() {
  const { id: postId }  = useLocalSearchParams<{ id: string }>();
  const { user }        = useAuthStore();
  const { toggleLike }  = useFeedStore();
  const router          = useRouter();
  const insets          = useSafeAreaInsets();
  const { colors }      = useThemeStore();

  const [post,      setPost]      = useState<any>(null);
  const [comments,  setComments]  = useState<any[]>([]);
  const [text,      setText]      = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  
  const keyboardOffset = useKeyboardOffset();
  const inputRef = useRef<TextInput>(null);

  useEffect(() => { loadData(); }, [postId]);

  const loadData = async () => {
    try {
      const [postRes, commentsRes] = await Promise.all([
        api.get(`/posts/${postId}`),
        api.get(`/posts/${postId}/comments`),
      ]);
      setPost(postRes.data);
      setComments(commentsRes.data);
    } catch {
      Alert.alert('Erreur', 'Impossible de charger le post.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLike = useCallback(async () => {
    if (!post) return;
    toggleLike(post.id);
    setPost((p: any) => ({
      ...p,
      is_liked:    !p.is_liked,
      likes_count: p.likes_count + (p.is_liked ? -1 : 1),
    }));
  }, [post]);

  const handleComment = async () => {
    if (!text.trim() || isSending) return;
    const content = text.trim();
    setText('');
    setIsSending(true);
    try {
      const { data } = await api.post(`/posts/${postId}/comments`, { content });
      setComments(prev => [...prev, data]);
      setPost((p: any) => ({ ...p, comments_count: p.comments_count + 1 }));
    } catch {
      Alert.alert('Erreur', "Impossible d'envoyer le commentaire.");
      setText(content);
    } finally {
      setIsSending(false);
    }
  };

  const handleDeleteComment = useCallback((commentId: string) => {
    Alert.alert(
      'Supprimer le commentaire',
      'Ce commentaire sera définitivement supprimé.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer', style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/posts/${postId}/comments/${commentId}`);
              setComments(prev => prev.filter(c => c.id !== commentId));
              setPost((p: any) => p ? { ...p, comments_count: p.comments_count - 1 } : p);
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer ce commentaire.');
            }
          },
        },
      ]
    );
  }, [postId]);

  const styles = useMemo(() => StyleSheet.create({
    container:       { flex: 1, backgroundColor: colors.background },
    loader:          { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
    nav:             { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingBottom: 8 },
    backBtn:         { padding: 8 },
    navTitle:        { fontSize: 16, fontWeight: '700', color: colors.text },
    authorRow:       { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
    avatar:          { width: 38, height: 38, borderRadius: 19 },
    avatarFallback:  { backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
    avatarLetter:    { color: colors.primary, fontWeight: '700', fontSize: 16 },
    avatarLetterSm:  { color: colors.primary, fontWeight: '700', fontSize: 12 },
    authorName:      { color: colors.text, fontWeight: '700', fontSize: 14 },
    authorUsername:  { color: colors.textMuted, fontSize: 12 },
    media:           { width: '100%', aspectRatio: 1, backgroundColor: colors.surface },
    actions:         { flexDirection: 'row', padding: 8, gap: 4 },
    actionBtn:       { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4 },
    actionCount:     { color: colors.text, fontSize: 13 },
    captionBox:      { paddingHorizontal: 12, paddingBottom: 8 },
    caption:         { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    captionAuthor:   { fontWeight: '700', color: colors.text },
    hashtags:        { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 8, gap: 6 },
    hashtag:         { color: colors.primary, fontSize: 13 },
    commentsHeader:  { paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border },
    commentsTitle:   { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
    commentItem:     { flexDirection: 'row', padding: 12, gap: 10, alignItems: 'flex-start' },
    commentAvatar:   { width: 32, height: 32, borderRadius: 16, flexShrink: 0 },
    commentBubble:   { flex: 1, backgroundColor: colors.surface, borderRadius: 12, padding: 10 },
    commentAuthor:   { color: colors.text, fontWeight: '700', fontSize: 13, marginBottom: 4 },
    commentText:     { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
    emptyComments:   { padding: 24, alignItems: 'center' },
    emptyText:       { color: colors.textMuted, fontSize: 14 },
    inputArea:       { position: 'absolute', bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border, gap: 10 },
    inputAvatar:     { width: 32, height: 32, borderRadius: 16 },
    input:           { flex: 1, backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: colors.text, maxHeight: 100, borderWidth: 1, borderColor: colors.border },
    sendBtn:         { padding: 8 },
    sendBtnDisabled: { opacity: 0.4 },
  }), [colors]);

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!post) return null;

  // Header statique — ne contient PAS la vidéo
  // La vidéo est rendue séparément hors du FlatList header
  const postInfoHeader = (
    <View>
      {/* Nav */}
      <View style={[styles.nav, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Publication</Text>
        <View style={{ width: 42 }} />
      </View>

      {/* Auteur */}
      <TouchableOpacity
        style={styles.authorRow}
        onPress={() => router.push(`/profile/${post.author?.id}` as any)}
      >
        {post.author?.avatar_url ? (
          <Image source={{ uri: post.author.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>
              {post.author?.display_name?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
        )}
        <View>
          <Text style={styles.authorName}>{post.author?.display_name}</Text>
          <Text style={styles.authorUsername}>@{post.author?.username}</Text>
        </View>
      </TouchableOpacity>

      {/* Image (si pas vidéo) */}
      {post.media_type !== 'video' && (
        <Image
          source={{ uri: post.media_url }}
          style={styles.media}
          resizeMode="cover"
        />
      )}

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
          <Ionicons
            name={post.is_liked ? 'heart' : 'heart-outline'}
            size={26}
            color={post.is_liked ? '#FF4D6D' : colors.text}
          />
          <Text style={styles.actionCount}>{post.likes_count}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => inputRef.current?.focus()}
        >
          <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
          <Text style={styles.actionCount}>{post.comments_count}</Text>
        </TouchableOpacity>
      </View>

      {/* Légende */}
      {post.caption ? (
        <View style={styles.captionBox}>
          <Text style={styles.caption}>
            <Text style={styles.captionAuthor}>{post.author?.display_name} </Text>
            {post.caption}
          </Text>
        </View>
      ) : null}

      {/* Hashtags */}
      {post.hashtags?.length > 0 && (
        <View style={styles.hashtags}>
          {post.hashtags.map((tag: string) => (
            <Text key={tag} style={styles.hashtag}>#{tag}</Text>
          ))}
        </View>
      )}

      {/* Titre commentaires */}
      <View style={styles.commentsHeader}>
        <Text style={styles.commentsTitle}>
          {post.comments_count} commentaire{post.comments_count !== 1 ? 's' : ''}
        </Text>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/*
        ScrollView englobant : nav + auteur + [vidéo stable] + actions + commentaires
        La vidéo est HORS du FlatList pour ne jamais être remontée
      */}
      <FlatList
        data={comments}
        keyExtractor={item => item.id}
        ListHeaderComponent={() => (
          <View>
            {/* Nav + auteur */}
            <View style={[styles.nav, { paddingTop: insets.top + 8 }]}>
              <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                <Ionicons name="chevron-back" size={26} color={colors.text} />
              </TouchableOpacity>
              <Text style={styles.navTitle}>Publication</Text>
              <View style={{ width: 42 }} />
            </View>

            <TouchableOpacity
              style={styles.authorRow}
              onPress={() => router.push(`/profile/${post.author?.id}` as any)}
            >
              {post.author?.avatar_url ? (
                <Image source={{ uri: post.author.avatar_url }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarLetter}>
                    {post.author?.display_name?.[0]?.toUpperCase() ?? '?'}
                  </Text>
                </View>
              )}
              <View>
                <Text style={styles.authorName}>{post.author?.display_name}</Text>
                <Text style={styles.authorUsername}>@{post.author?.username}</Text>
              </View>
            </TouchableOpacity>

            {/* ── Vidéo dans son composant isolé ── */}
            {post.media_type === 'video' ? (
              <VideoPlayer uri={post.media_url} />
            ) : (
              <Image
                source={{ uri: post.media_url }}
                style={styles.media}
                resizeMode="cover"
              />
            )}

            {/* Actions */}
            <View style={styles.actions}>
              <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
                <Ionicons
                  name={post.is_liked ? 'heart' : 'heart-outline'}
                  size={26}
                  color={post.is_liked ? '#FF4D6D' : colors.text}
                />
                <Text style={styles.actionCount}>{post.likes_count}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => inputRef.current?.focus()}
              >
                <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
                <Text style={styles.actionCount}>{post.comments_count}</Text>
              </TouchableOpacity>
            </View>

            {post.caption ? (
              <View style={styles.captionBox}>
                <Text style={styles.caption}>
                  <Text style={styles.captionAuthor}>{post.author?.display_name} </Text>
                  {post.caption}
                </Text>
              </View>
            ) : null}

            {post.hashtags?.length > 0 && (
              <View style={styles.hashtags}>
                {post.hashtags.map((tag: string) => (
                  <Text key={tag} style={styles.hashtag}>#{tag}</Text>
                ))}
              </View>
            )}

            <View style={styles.commentsHeader}>
              <Text style={styles.commentsTitle}>
                {post.comments_count} commentaire{post.comments_count !== 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        )}
        renderItem={({ item }) => {
          const isMyComment = item.author?.id === user?.id;
          return (
            <TouchableOpacity
              onLongPress={() => isMyComment && handleDeleteComment(item.id)}
              delayLongPress={500}
              activeOpacity={1}
            >
              <View style={styles.commentItem}>
                {item.author?.avatar_url ? (
                  <Image source={{ uri: item.author.avatar_url }} style={styles.commentAvatar} />
                ) : (
                  <View style={[styles.commentAvatar, styles.avatarFallback]}>
                    <Text style={styles.avatarLetterSm}>
                      {item.author?.display_name?.[0]?.toUpperCase() ?? '?'}
                    </Text>
                  </View>
                )}
                <View style={styles.commentBubble}>
                  <Text style={styles.commentAuthor}>
                    {item.author?.display_name ?? item.author?.username}
                  </Text>
                  <Text style={styles.commentText}>{item.content}</Text>
                </View>
                {isMyComment && (
                  <TouchableOpacity onPress={() => handleDeleteComment(item.id)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyComments}>
            <Text style={styles.emptyText}>Aucun commentaire — sois le premier !</Text>
          </View>
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 80 }}
      />

      {/* Zone de saisie */}
      <View style={[styles.inputArea, { paddingBottom: insets.bottom + 8 }, {bottom: keyboardOffset}]}>
        {user?.avatar_url ? (
          <Image source={{ uri: user.avatar_url }} style={styles.inputAvatar} />
        ) : (
          <View style={[styles.inputAvatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetterSm}>
              {user?.display_name?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
        )}

        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder="Ajoute un commentaire..."
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          multiline
          maxLength={300}
        />

        <TouchableOpacity
          style={[styles.sendBtn, !text.trim() && styles.sendBtnDisabled]}
          onPress={handleComment}
          disabled={!text.trim() || isSending}
        >
          {isSending
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Ionicons name="send" size={20} color={colors.primary} />
          }
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
