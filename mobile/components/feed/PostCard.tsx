/**
 * components/feed/PostCard.tsx
 * PostCard enrichi — double tap like, caption expandable,
 * hashtags cliquables, date relative, animation cœur
 */
import { useState, useRef, useCallback, useEffect  } from 'react';
import {
  View, Text, Image, TouchableOpacity,
  StyleSheet, Dimensions, Share, Modal,
  Alert, Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import { useFeedStore } from '../../store/feedStore';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  post:       any;
  onDeleted?: (postId: string) => void;
  isVisible?: boolean;
}

// ── Formatage date relative ────────────────────────────────
function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const s    = Math.floor(diff / 1000);
  if (s < 60)   return 'maintenant';
  const m = Math.floor(s / 60);
  if (m < 60)   return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24)   return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7)    return `${d}j`;
  const w = Math.floor(d / 7);
  if (w < 4)    return `${w} sem`;
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

// ── Composant texte enrichi (hashtags + mentions) ─────────
function RichText({
  text,
  style,
  onHashtag,
  onMention,
  numberOfLines,
}: {
  text:         string;
  style?:       any;
  onHashtag?:   (tag: string) => void;
  onMention?:   (user: string) => void;
  numberOfLines?: number;
}) {
  const parts = text.split(/(#\w+|@\w+)/g);
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((part, i) => {
        if (part.startsWith('#')) {
          return (
            <Text
              key={i}
              style={styles.hashtag}
              onPress={() => onHashtag?.(part.slice(1))}
            >
              {part}
            </Text>
          );
        }
        if (part.startsWith('@')) {
          return (
            <Text
              key={i}
              style={styles.mention}
              onPress={() => onMention?.(part.slice(1))}
            >
              {part}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

//export default function PostCard({ post, onDeleted }: Props) {
export default function PostCard({
  post,
  onDeleted,
  isVisible = true,
}: Props) {
  const { toggleLike } = useFeedStore();
  const { user }       = useAuthStore();
  const router         = useRouter();

  const videoRef    = useRef<Video>(null);
  const heartAnim   = useRef(new Animated.Value(0)).current;
  const lastTap     = useRef<number>(0);

  const [menuVisible,    setMenuVisible]    = useState(false);
  const [localPost,      setLocalPost]      = useState(post);
  const [isMuted,        setIsMuted]        = useState(false);
  const [isPlaying,      setIsPlaying]      = useState(false);
  const [isLoaded,       setIsLoaded]       = useState(false);
  const [showHeart,      setShowHeart]      = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  useEffect(() => {
  if (
    localPost.media_type !== 'video' ||
    !videoRef.current ||
    !isLoaded
  ) return;

  const handleVisibility = async () => {
    try {
      if (isVisible) {
        await videoRef.current?.playAsync();
        setIsPlaying(true);
      } else {
        await videoRef.current?.pauseAsync();
        setIsPlaying(false);
      }
    } catch {}
  };

  handleVisibility();
}, [isVisible, isLoaded]);
  const isMine     = localPost.author?.id === user?.id;
  const authorName = localPost.author?.display_name
                  ?? localPost.author?.username
                  ?? '?';

  const isNew = Date.now() - new Date(localPost.created_at).getTime() < 3600000; // < 1h

  // ── Like ─────────────────────────────────────────────────
  const handleLike = useCallback(() => {
    toggleLike(localPost.id);
    setLocalPost((p: any) => ({
      ...p,
      is_liked:    !p.is_liked,
      likes_count: p.likes_count + (p.is_liked ? -1 : 1),
    }));
  }, [localPost.id, localPost.is_liked]);

  // ── Double tap like ───────────────────────────────────────
  const handleDoubleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      // Double tap détecté
      if (!localPost.is_liked) {
        handleLike();
      }
      // Animation cœur
      setShowHeart(true);
      heartAnim.setValue(0);
      Animated.sequence([
        Animated.spring(heartAnim, {
          toValue:         1,
          useNativeDriver: true,
          tension:         100,
          friction:        6,
        }),
        Animated.delay(600),
        Animated.timing(heartAnim, {
          toValue:         0,
          duration:        300,
          useNativeDriver: true,
        }),
      ]).start(() => setShowHeart(false));
    }
    lastTap.current = now;
  }, [localPost.is_liked, handleLike]);

  // ── Share ─────────────────────────────────────────────────
  const handleShare = async () => {
    try {
      await Share.share({
        message: localPost.caption
          ? `${localPost.caption}\n\nVoir sur LinkAI`
          : 'Regarde ce post sur LinkAI !',
      });
    } catch {}
  };

  // ── Delete ────────────────────────────────────────────────
  const handleDelete = () => {
    setMenuVisible(false);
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
              await api.delete(`/posts/${localPost.id}`);
              onDeleted?.(localPost.id);
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer ce post.');
            }
          },
        },
      ]
    );
  };

  // ── Vidéo ─────────────────────────────────────────────────
  const handleVideoTap = async () => {
    handleDoubleTap();
    if (!videoRef.current || !isLoaded) return;
    try {
      if (isPlaying) {
        await videoRef.current.pauseAsync();
      } else {
        await videoRef.current.playAsync();
      }
    } catch {}
  };

  const handleMute = async () => {
    if (!videoRef.current) return;
    try {
      await videoRef.current.setIsMutedAsync(!isMuted);
      setIsMuted(!isMuted);
    } catch {}
  };

  // ── Hashtag search ────────────────────────────────────────
  const handleHashtag = (tag: string) => {
    router.push(`/explore?hashtag=${tag}` as any);
  };

  // ── Mention ───────────────────────────────────────────────
  const handleMention = async (username: string) => {
    try {
      const { data } = await api.get(`/users/search?q=${username}`);
      if (data.length > 0) {
        router.push(`/profile/${data[0].id}` as any);
      }
    } catch {}
  };

  const captionIsLong = (localPost.caption?.length ?? 0) > 100;

  return (
    <View style={styles.card}>

      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() =>
            localPost.author?.id &&
            router.push(`/profile/${localPost.author.id}` as any)
          }
        >
          {localPost.author?.avatar_url ? (
            <Image
              source={{ uri: localPost.author.avatar_url }}
              style={styles.avatar}
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {authorName[0].toUpperCase()}
              </Text>
            </View>
          )}

          <View>
            <View style={styles.nameRow}>
              <Text style={styles.authorName}>{authorName}</Text>
              {isNew && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>Nouveau</Text>
                </View>
              )}
            </View>
            <Text style={styles.postTime}>{timeAgo(localPost.created_at)}</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuTrigger}
          onPress={() => setMenuVisible(true)}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#888" />
        </TouchableOpacity>
      </View>

      {/* ── Média ── */}
      <View style={styles.mediaContainer}>
        {localPost.media_type === 'video' ? (
          <View style={styles.videoContainer}>
            <Video
              ref={videoRef}
              source={{ uri: localPost.media_url }}
              style={styles.media}
              resizeMode={ResizeMode.COVER}
              isLooping
              isMuted={isMuted}
              shouldPlay={isVisible}
              onPlaybackStatusUpdate={(status: AVPlaybackStatus) => {
                if (status.isLoaded) {
                  setIsLoaded(true);
                  setIsPlaying(status.isPlaying);
                }
              }}
            />

            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              onPress={handleVideoTap}
              activeOpacity={1}
            >
              {!isPlaying && isLoaded && (
                <View style={styles.playOverlay}>
                  <View style={styles.playBtn}>
                    <Ionicons name="play" size={28} color="#FFF" />
                  </View>
                </View>
              )}
            </TouchableOpacity>

            {isLoaded && (
              <TouchableOpacity style={styles.muteBtn} onPress={handleMute}>
                <View style={styles.muteBtnInner}>
                  <Ionicons
                    name={isMuted ? 'volume-mute' : 'volume-high'}
                    size={14}
                    color="#FFF"
                  />
                </View>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <TouchableOpacity
            activeOpacity={1}
            onPress={handleDoubleTap}
          >
            <Image
              source={{ uri: localPost.media_url }}
              style={styles.media}
              resizeMode="cover"
            />
          </TouchableOpacity>
        )}

        {/* ── Animation cœur double tap ── */}
        {showHeart && (
          <Animated.View
            style={[
              styles.heartOverlay,
              {
                opacity:   heartAnim,
                transform: [{ scale: heartAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.3, 1.3, 1] }) }],
              },
            ]}
            pointerEvents="none"
          >
            <Ionicons name="heart" size={90} color="#FF4D6D" />
          </Animated.View>
        )}
      </View>

      {/* ── Actions ── */}
      <View style={styles.actions}>
        <View style={styles.actionsLeft}>
          <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
            <Ionicons
              name={localPost.is_liked ? 'heart' : 'heart-outline'}
              size={26}
              color={localPost.is_liked ? '#FF4D6D' : '#FFF'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push(`/post/likes/${localPost.id}` as any)}
          >
            <Text style={styles.count}>{localPost.likes_count}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => router.push(`/post/${localPost.id}` as any)}
          >
            <Ionicons name="chatbubble-outline" size={24} color="#FFF" />
          </TouchableOpacity>

          <Text style={styles.count}>{localPost.comments_count}</Text>

          <TouchableOpacity style={styles.actionBtn} onPress={handleShare}>
            <Ionicons name="paper-plane-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* Bookmark */}
        <TouchableOpacity style={styles.actionBtn}>
          <Ionicons name="bookmark-outline" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* ── Caption ── */}
      {localPost.caption ? (
        <View style={styles.captionBox}>
          <RichText
            text={`${authorName} ${localPost.caption}`}
            style={styles.captionText}
            numberOfLines={captionExpanded ? undefined : (captionIsLong ? 2 : undefined)}
            onHashtag={handleHashtag}
            onMention={handleMention}
          />
          {captionIsLong && (
            <TouchableOpacity
              onPress={() => setCaptionExpanded(!captionExpanded)}
            >
              <Text style={styles.seeMore}>
                {captionExpanded ? 'Voir moins' : 'Voir plus'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}

      {/* ── Lien vers commentaires ── */}
      {localPost.comments_count > 0 && (
        <TouchableOpacity
          style={styles.commentsLink}
          onPress={() => router.push(`/post/${localPost.id}` as any)}
        >
          <Text style={styles.commentsLinkText}>
            Voir les {localPost.comments_count} commentaire
            {localPost.comments_count > 1 ? 's' : ''}
          </Text>
        </TouchableOpacity>
      )}

      {/* ── Modal menu 3 points ── */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMenuVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setMenuVisible(false)}
        >
          <View style={styles.menuSheet}>
            <View style={styles.menuHandle} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setMenuVisible(false);
                router.push(`/post/${localPost.id}` as any);
              }}
            >
              <Ionicons name="chatbubble-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Voir les commentaires</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setMenuVisible(false);
                router.push(`/post/likes/${localPost.id}` as any);
              }}
            >
              <Ionicons name="heart-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Voir les likes</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => { setMenuVisible(false); handleShare(); }}
            >
              <Ionicons name="share-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Partager</Text>
            </TouchableOpacity>

            {!isMine && (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  setMenuVisible(false);
                  if (localPost.author?.id) {
                    router.push(`/profile/${localPost.author.id}` as any);
                  }
                }}
              >
                <Ionicons name="person-outline" size={22} color="#FFF" />
                <Text style={styles.menuItemText}>Voir le profil</Text>
              </TouchableOpacity>
            )}

            {isMine && (
              <>
                <View style={styles.menuDivider} />
                <TouchableOpacity style={styles.menuItem} onPress={handleDelete}>
                  <Ionicons name="trash-outline" size={22} color="#FF4444" />
                  <Text style={[styles.menuItemText, { color: '#FF4444' }]}>
                    Supprimer
                  </Text>
                </TouchableOpacity>
              </>
            )}

            <View style={styles.menuDivider} />
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => setMenuVisible(false)}
            >
              <Ionicons name="close-outline" size={22} color="#888" />
              <Text style={[styles.menuItemText, { color: '#888' }]}>
                Annuler
              </Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  card:            { backgroundColor: '#0A0A0F', marginBottom: 8 },
  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 10 },
  authorRow:       { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  avatar:          { width: 38, height: 38, borderRadius: 19 },
  avatarFallback:  { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:    { color: '#6C63FF', fontWeight: '700', fontSize: 16 },
  nameRow:         { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorName:      { color: '#FFF', fontWeight: '700', fontSize: 14 },
  postTime:        { color: '#555', fontSize: 11, marginTop: 1 },
  newBadge:        { backgroundColor: '#6C63FF', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  newBadgeText:    { color: '#FFF', fontSize: 10, fontWeight: '700' },
  menuTrigger:     { padding: 8 },
  mediaContainer:  { position: 'relative' },
  media:           { width: SCREEN_W, height: SCREEN_W, backgroundColor: '#16161E' },
  videoContainer:  { width: SCREEN_W, height: SCREEN_W, backgroundColor: '#000', position: 'relative' },
  playOverlay:     { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  playBtn:         { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  muteBtn:         { position: 'absolute', bottom: 10, right: 10 },
  muteBtnInner:    { width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  heartOverlay:    { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  actions:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6 },
  actionsLeft:     { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionBtn:       { padding: 6 },
  count:           { color: '#FFF', fontSize: 13, marginRight: 6 },
  captionBox:      { paddingHorizontal: 12, paddingBottom: 6 },
  captionText:     { color: '#CCC', fontSize: 14, lineHeight: 20 },
  seeMore:         { color: '#888', fontSize: 13, marginTop: 2 },
  hashtag:         { color: '#6C63FF', fontWeight: '600' },
  mention:         { color: '#22C55E', fontWeight: '600' },
  commentsLink:    { paddingHorizontal: 12, paddingBottom: 10 },
  commentsLinkText:{ color: '#555', fontSize: 13 },
  modalOverlay:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  menuSheet:       { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 8, paddingBottom: 32, borderWidth: 1, borderColor: '#2A2A3A' },
  menuHandle:      { width: 40, height: 4, borderRadius: 2, backgroundColor: '#2A2A3A', alignSelf: 'center', marginBottom: 8 },
  menuItem:        { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16 },
  menuItemText:    { fontSize: 16, color: '#FFF', fontWeight: '500' },
  menuDivider:     { height: 1, backgroundColor: '#2A2A3A', marginVertical: 4 },
});