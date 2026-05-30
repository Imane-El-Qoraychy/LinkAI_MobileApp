/**
 * app/stories/[userId].tsx — version corrigée
 */
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, Image, TouchableOpacity,
  StyleSheet, Dimensions, ActivityIndicator,
  Animated, TextInput, KeyboardAvoidingView,
  Platform, FlatList, Modal, Alert, Keyboard,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode } from 'expo-av';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

import { useKeyboardOffset } from '../../hooks/useKeyboardOffset';

const { width: W, height: H } = Dimensions.get('window');
const STORY_DURATION           = 5000;
const REACTIONS                = ['❤️', '🔥', '😮', '😂', '👏', '💜'];

export default function StoryViewerScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { user }   = useAuthStore();
  const router     = useRouter();
  const insets     = useSafeAreaInsets();

  const [stories,       setStories]       = useState<any[]>([]);
  const [currentIndex,  setCurrentIndex]  = useState(0);
  const [isLoading,     setIsLoading]     = useState(true);
  const [isPaused,      setIsPaused]      = useState(false);
  const [author,        setAuthor]        = useState<any>(null);
  const [replyText,     setReplyText]     = useState('');
  const [showReactions, setShowReactions] = useState(false);
  const [showViews,     setShowViews]     = useState(false);
  const [views,       setViewers]       = useState<any[]>([]);
  const [isSending,     setIsSending]     = useState(false);
  const [keyboardH,     setKeyboardH]     = useState(0);
  const [reactionAnim]                    = useState(new Animated.Value(0));

  const keyboardOffset = useKeyboardOffset();

  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressRef  = useRef<Animated.CompositeAnimation | null>(null);

  // Écouter le clavier
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', e => {
      setKeyboardH(e.endCoordinates.height);
      setIsPaused(true);
      stopProgress();
    });
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardH(0);
      if (!replyText) {
        setIsPaused(false);
        startProgress();
      }
    });
    return () => { show.remove(); hide.remove(); };
  }, [replyText]);

  useEffect(() => {
    loadStories();
  }, [userId]);

  useEffect(() => {
    if (stories.length > 0 && !isLoading && !isPaused) {
      startProgress();
      markAsSeen();
    }
    return stopProgress;
  }, [currentIndex, stories, isLoading, isPaused]);

  const loadStories = async () => {
    try {
      const { data } = await api.get('/stories/');
      const group    = data.find((g: any) => g.author?.id === userId);
      if (!group) { router.replace('/tabs/feed' as any); return; }
      setAuthor(group.author);
      setStories(group.stories);
    } catch {
      router.replace('/tabs/feed' as any);
    } finally {
      setIsLoading(false);
    }
  };

  const markAsSeen = async () => {
    const story = stories[currentIndex];
    if (!story) return;
    try { await api.post(`/stories/${story.id}/view`); } catch {}
  };

  const startProgress = () => {
    stopProgress();
    progressAnim.setValue(0);
    progressRef.current = Animated.timing(progressAnim, {
      toValue:         1,
      duration:        STORY_DURATION,
      useNativeDriver: false,
    });
    progressRef.current.start(({ finished }) => {
      if (finished) goNext();
    });
  };

  const stopProgress = () => progressRef.current?.stop();

  const goNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(i => i + 1);
    } else {
      router.replace('/tabs/feed' as any);
    }
  }, [currentIndex, stories.length]);

  const goPrev = useCallback(() => {
    if (currentIndex > 0) setCurrentIndex(i => i - 1);
  }, [currentIndex]);

  const togglePause = () => {
    if (isPaused) {
      setIsPaused(false);
      startProgress();
    } else {
      setIsPaused(true);
      stopProgress();
    }
  };

  const handleDelete = async () => {
    const story = stories[currentIndex];
    if (!story) return;
    Alert.alert('Supprimer', 'Supprimer cette story ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text:    'Supprimer',
        style:   'destructive',
        onPress: async () => {
          try {
            await api.delete(`/stories/${story.id}`);
            const next = stories.filter((s: any) => s.id !== story.id);
            if (next.length === 0) {
              router.replace('/tabs/feed' as any);
              return;
            }
            setStories(next);
            setCurrentIndex(Math.min(currentIndex, next.length - 1));
          } catch {
            Alert.alert('Erreur', 'Impossible de supprimer.');
          }
        },
      },
    ]);
  };

  const handleReaction = async (emoji: string) => {
    const story = stories[currentIndex];
    setShowReactions(false);
    setIsPaused(false);
    startProgress();
    try {
      await api.post(`/stories/${story.id}/react`, { emoji });
      setStories(prev => prev.map((s: any, i: number) =>
        i === currentIndex
          ? { ...s, my_reaction: s.my_reaction === emoji ? null : emoji }
          : s
      ));
      Animated.sequence([
        Animated.spring(reactionAnim, { toValue: 1, useNativeDriver: true }),
        Animated.delay(600),
        Animated.timing(reactionAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
    } catch {}
  };

  const handleReply = async () => {
    if (!replyText.trim() || isSending) return;
    const story = stories[currentIndex];
    setIsSending(true);
    try {
      await api.post(`/stories/${story.id}/reply`, { message: replyText.trim() });
      setReplyText('');
      Keyboard.dismiss();
      Alert.alert('✅', 'Réponse envoyée !');
      setIsPaused(false);
      startProgress();
    } catch {
      Alert.alert('Erreur', 'Impossible d\'envoyer la réponse.');
    } finally {
      setIsSending(false);
    }
  };

  // const handleShowViews = async () => {
  //   const story = stories[currentIndex];
  //   setIsPaused(true);
  //   stopProgress();
  //   try {
  //     const { data } = await api.get(`/stories/${story.id}/viewers`);
  //     setViewers(data);
  //     setShowViews(true);
  //   } catch {
  //     Alert.alert('Erreur', 'Impossible de charger les vues.');
  //   }
  // };

  const handleShowViews = async () => {
  const story = stories[currentIndex];
  if (!story) return;

  // Pause d'abord
  setIsPaused(true);
  stopProgress();

  try {
    const { data } = await api.post(`/stories/${story.id}/views`);
    console.log('[Story] Viewers:', data.length);
    setViewers(data);
    // Ouvrir le modal après avoir les données
    setShowViews(true);
  } catch (e) {
    console.log('[Story] Erreur vues:', e);
    Alert.alert('Erreur', 'Impossible de charger les vues.');
    setIsPaused(false);
    startProgress();
  }
};

  if (isLoading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator color="#6C63FF" size="large" />
      </View>
    );
  }

  const story   = stories[currentIndex];
  const isOwner = story?.author_id === user?.id;

  return (
    <View style={styles.container}>
      {/* ── Média ── */}
      {story?.media_type === 'video' ? (
        <Video
          source={{ uri: story.media_url }}
          style={StyleSheet.absoluteFill}
          resizeMode={ResizeMode.COVER}
          shouldPlay={!isPaused}
          isLooping={false}
          isMuted={false}
        />
      ) : (
        <Image
          source={{ uri: story?.media_url }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {/* Overlays gradient */}
      <View style={styles.topGradient}    pointerEvents="none" />
      <View style={styles.bottomGradient} pointerEvents="none" />

      {/* ── Progress bars ── */}
      <View style={[styles.progressBars, { paddingTop: insets.top + 6 }]}>
        {stories.map((_: any, i: number) => (
          <View key={i} style={styles.progressTrack}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  width: i < currentIndex ? '100%'
                    : i === currentIndex
                    ? progressAnim.interpolate({
                        inputRange:  [0, 1],
                        outputRange: ['0%', '100%'],
                      })
                    : '0%',
                },
              ]}
            />
          </View>
        ))}
      </View>

      {/* ── Header ── */}
      <View style={[styles.header, { paddingTop: insets.top + 26 }]}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => {
            router.replace('/tabs/feed' as any);
            setTimeout(() => router.push(`/profile/${author?.id}` as any), 300);
          }}
        >
          {author?.avatar_url ? (
            <Image source={{ uri: author.avatar_url }} style={styles.headerAvatar} />
          ) : (
            <View style={[styles.headerAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {author?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View>
            <Text style={styles.headerName}>{author?.display_name}</Text>
            <Text style={styles.headerTime}>{getTimeAgo(story?.created_at)}</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.headerRight}>
          {/* Pause/Play */}
          <TouchableOpacity onPress={togglePause} style={styles.headerBtn}>
            <Ionicons
              name={isPaused ? 'play-circle-outline' : 'pause-circle-outline'}
              size={24}
              color="#FFF"
            />
          </TouchableOpacity>

          {/* Supprimer si owner */}
          {isOwner && (
            <TouchableOpacity onPress={handleDelete} style={styles.headerBtn}>
              <Ionicons name="trash-outline" size={20} color="#FFF" />
            </TouchableOpacity>
          )}

          {/* Fermer */}
          <TouchableOpacity
            onPress={() => router.replace('/tabs/feed' as any)}
            style={styles.headerBtn}
          >
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Caption ── */}
      {story?.caption ? (
        <View style={styles.captionBox} pointerEvents="none">
          <Text style={styles.captionText}>{story.caption}</Text>
        </View>
      ) : null}

      {/* ── Emoji réaction animé ── */}
      {story?.my_reaction && (
        <Animated.View
          style={[styles.myReactionBadge, { opacity: reactionAnim }]}
          pointerEvents="none"
        >
          <Text style={{ fontSize: 60 }}>{story.my_reaction}</Text>
        </Animated.View>
      )}

      {/* ── Zones tap gauche/droite ── */}
      {!showReactions && keyboardH === 0 && (
        <View style={styles.tapZones} pointerEvents="box-none">
          <TouchableOpacity
            style={styles.tapLeft}
            onPress={goPrev}
            onLongPress={() => { setIsPaused(true); stopProgress(); }}
            onPressOut={() => { if (!isPaused) startProgress(); }}
            activeOpacity={1}
          />
          <TouchableOpacity
            style={styles.tapRight}
            onPress={goNext}
            onLongPress={() => { setIsPaused(true); stopProgress(); }}
            onPressOut={() => { if (!isPaused) startProgress(); }}
            activeOpacity={1}
          />
        </View>
      )}

      {/* ── Barre basse — se déplace avec le clavier ── */}
      <View
        style={[
          styles.bottomBar,
          {
            bottom:        keyboardH > 0 ? keyboardH : insets.bottom + 8,
            paddingBottom: keyboardH > 0 ? 8 : 0,
          },
          { bottom: keyboardOffset > 0 ? keyboardOffset + 40 : insets.bottom + 8 }
        ]}
      >
        {isOwner ? (
          <TouchableOpacity
            style={styles.viewsBtn}
            onPress={handleShowViews}
            activeOpacity={0.7}
          >
            <Ionicons name="eye-outline" size={20} color="#FFF" />
            <Text style={styles.viewsText}>
              {story?.views_count ?? 0} vue{(story?.views_count ?? 0) !== 1 ? 's' : ''}
            </Text>
            <Ionicons name="chevron-up" size={16} color="rgba(255,255,255,0.6)" />
          </TouchableOpacity>
        ) :  (
          <View style={styles.replyRow}>
            <TextInput
              style={styles.replyInput}
              placeholder={`Répondre à ${author?.display_name}...`}
              placeholderTextColor="rgba(255,255,255,0.5)"
              value={replyText}
              onChangeText={setReplyText}
              multiline={false}
              returnKeyType="send"
              onSubmitEditing={handleReply}
            />

            {replyText.trim() ? (
              <TouchableOpacity
                style={styles.sendBtn}
                onPress={handleReply}
                disabled={isSending}
              >
                {isSending
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <Ionicons name="send" size={20} color="#FFF" />
                }
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.reactBtn}
                onPress={() => {
                  setShowReactions(true);
                  setIsPaused(true);
                  stopProgress();
                }}
              >
                <Text style={{ fontSize: 22 }}>
                  {story?.my_reaction ?? '😊'}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* ── Picker réactions ── */}
      {showReactions && (
        <TouchableOpacity
          style={styles.reactionsOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowReactions(false);
            setIsPaused(false);
            startProgress();
          }}
        >
          <View style={[styles.reactionsPicker, { bottom: insets.bottom + 80 }]}>
            {REACTIONS.map(emoji => (
              <TouchableOpacity
                key={emoji}
                style={[
                  styles.reactionEmoji,
                  story?.my_reaction === emoji && styles.reactionEmojiActive,
                ]}
                onPress={() => handleReaction(emoji)}
              >
                <Text style={{ fontSize: 28 }}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      )}

      {/* ── Modal vues ── */}
      <Modal
        visible={showViews}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setShowViews(false);
          setIsPaused(false);
          startProgress();
        }}
      >
        <TouchableOpacity
          style={styles.viewsModalOverlay}
          activeOpacity={1}
          onPress={() => {
            setShowViews(false);
            setIsPaused(false);
            startProgress();
          }}
        >
          <View style={styles.viewsSheet}>
            <View style={styles.viewsHandle} />
            <Text style={styles.viewsTitle}>
              {views.length} vue{views.length !== 1 ? 's' : ''}
            </Text>

            <FlatList
              data={views}
              keyExtractor={item => item.id}
              renderItem={({ item }) => (
                <View style={styles.viewerItem}>
                  {item.avatar_url ? (
                    <Image source={{ uri: item.avatar_url }} style={styles.viewerAvatar} />
                  ) : (
                    <View style={[styles.viewerAvatar, styles.avatarFallback]}>
                      <Text style={styles.avatarLetter}>
                        {item.display_name?.[0]?.toUpperCase() ?? '?'}
                      </Text>
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.viewerName}>{item.display_name}</Text>
                    <Text style={styles.viewerTime}>
                      {item.viewed_at ? getTimeAgo(item.viewed_at) : ''}
                    </Text>
                  </View>
                  {item.reaction
                    ? <Text style={{ fontSize: 22 }}>{item.reaction}</Text>
                    : <Ionicons name="eye-outline" size={16} color="#555" />
                  }
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyViews}>
                  <Ionicons name="eye-off-outline" size={40} color="#2A2A3A" />
                  <Text style={styles.emptyViewsText}>Aucune vue pour l'instant</Text>
                </View>
              }
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

function getTimeAgo(dateStr: string): string {
  if (!dateStr) return '';
  const diff  = Date.now() - new Date(dateStr).getTime();
  const mins  = Math.floor(diff / 60000);
  if (mins < 1)  return 'maintenant';
  if (mins < 60) return `${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}j`;
}

const styles = StyleSheet.create({
  container:          { flex: 1, backgroundColor: '#000' },
  loader:             { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  topGradient:        { position: 'absolute', top: 0, left: 0, right: 0, height: 180, backgroundColor: 'rgba(0,0,0,0.45)' },
  bottomGradient:     { position: 'absolute', bottom: 0, left: 0, right: 0, height: 180, backgroundColor: 'rgba(0,0,0,0.5)' },
  progressBars:       { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', gap: 3, paddingHorizontal: 10, zIndex: 10 },
  progressTrack:      { flex: 1, height: 2.5, backgroundColor: 'rgba(255,255,255,0.35)', borderRadius: 2 },
  progressFill:       { height: '100%', backgroundColor: '#FFF', borderRadius: 2 },
  header:             { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 10, zIndex: 10 },
  authorRow:          { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerAvatar:       { width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: '#FFF' },
  avatarFallback:     { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:       { color: '#6C63FF', fontWeight: '700', fontSize: 14 },
  headerName:         { color: '#FFF', fontWeight: '700', fontSize: 14 },
  headerTime:         { color: 'rgba(255,255,255,0.7)', fontSize: 11 },
  headerRight:        { flexDirection: 'row', alignItems: 'center' },
  headerBtn:          { padding: 8 },
  captionBox:         { position: 'absolute', bottom: 110, left: 16, right: 16, zIndex: 5 },
  captionText:        { color: '#FFF', fontSize: 15, fontWeight: '500', textShadowColor: '#000', textShadowRadius: 6, lineHeight: 22 },
  myReactionBadge:    { position: 'absolute', top: '35%', alignSelf: 'center', zIndex: 20 },
  tapZones:           { ...StyleSheet.absoluteFillObject, flexDirection: 'row', zIndex: 5 },
  tapLeft:            { flex: 1 },
  tapRight:           { flex: 2 },
  bottomBar:          { position: 'absolute', left: 0, right: 0, paddingHorizontal: 14, paddingTop: 10, zIndex: 10 },
  viewsBtn:           { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', paddingVertical: 12, backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 24, paddingHorizontal: 20 },
  viewsText:          { color: 'rgba(255,255,255,0.9)', fontSize: 15, fontWeight: '600' },
  replyRow:           { flexDirection: 'row', alignItems: 'center', gap: 10 },
  replyInput:         {
    flex:              1,
    borderWidth:       1.5,
    borderColor:       'rgba(255,255,255,0.6)',
    borderRadius:      24,
    paddingHorizontal: 18,
    paddingVertical:   12,
    color:             '#FFFFFF',
    fontSize:          14,
    backgroundColor:   'rgba(0,0,0,0.5)',
  },
  sendBtn:            { width: 46, height: 46, borderRadius: 23, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
  reactBtn:           { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)' },
  reactionsOverlay:   { ...StyleSheet.absoluteFillObject, zIndex: 20, justifyContent: 'flex-end' },
  reactionsPicker:    { position: 'absolute', flexDirection: 'row', alignSelf: 'center', backgroundColor: 'rgba(20,20,40,0.97)', borderRadius: 40, paddingHorizontal: 10, paddingVertical: 8, gap: 4, borderWidth: 1, borderColor: '#2A2A3A', left: 20, right: 20, justifyContent: 'space-around' },
  reactionEmoji:      { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center' },
  reactionEmojiActive:{ backgroundColor: 'rgba(108,99,255,0.35)' },
  viewsModalOverlay:  { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  viewsSheet:         { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: H * 0.55, paddingBottom: 32, borderWidth: 1, borderColor: '#2A2A3A' },
  viewsHandle:        { width: 40, height: 4, borderRadius: 2, backgroundColor: '#2A2A3A', alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  viewsTitle:         { color: '#FFF', fontSize: 16, fontWeight: '700', textAlign: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2A2A3A' },
  viewerItem:         { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  viewerAvatar:       { width: 42, height: 42, borderRadius: 21 },
  viewerName:         { color: '#FFF', fontWeight: '600', fontSize: 14 },
  viewerTime:         { color: '#555', fontSize: 12 },
  emptyViews:         { alignItems: 'center', paddingTop: 32, gap: 10 },
  emptyViewsText:     { color: '#555', fontSize: 14 },
});