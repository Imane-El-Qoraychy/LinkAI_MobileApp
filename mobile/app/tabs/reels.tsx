/**
 * app/tabs/reels.tsx
 * Reels style TikTok — scroll vertical plein écran
 */
import { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Dimensions, Image, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const { width: W, height: H } = Dimensions.get('window');

interface Reel {
  id:             string;
  author:         any;
  media_url:      string;
  media_type:     string;
  caption:        string;
  likes_count:    number;
  comments_count: number;
  is_liked:       boolean;
}

function ReelItem({
  reel,
  isActive,
  onLike,
  onComment,
  onProfile,
}: {
  reel:      Reel;
  isActive:  boolean;
  onLike:    (id: string) => void;
  onComment: (id: string) => void;
  onProfile: (id: string) => void;
}) {
  const videoRef = useRef<Video>(null);
  const [isMuted,   setIsMuted]   = useState(false);
  const [isLiked,   setIsLiked]   = useState(reel.is_liked);
  const [likes,     setLikes]     = useState(reel.likes_count);
  const [isPaused,  setIsPaused]  = useState(false);

  // Play/pause selon si visible
  useEffect(() => {
    if (reel.media_type !== 'video') return;
    if (isActive && !isPaused) {
      videoRef.current?.playAsync().catch(() => {});
    } else {
      videoRef.current?.pauseAsync().catch(() => {});
    }
  }, [isActive, isPaused]);

  const handleLike = () => {
    setIsLiked(!isLiked);
    setLikes(l => l + (isLiked ? -1 : 1));
    onLike(reel.id);
  };

  const handleTap = () => setIsPaused(p => !p);

  return (
    <View style={styles.reelContainer}>

      {/* Média plein écran */}
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        onPress={handleTap}
        activeOpacity={1}
      >
        {reel.media_type === 'video' ? (
          <Video
            ref={videoRef}
            source={{ uri: reel.media_url }}
            style={StyleSheet.absoluteFill}
            resizeMode={ResizeMode.COVER}
            isLooping
            isMuted={isMuted}
            shouldPlay={isActive && !isPaused}
          />
        ) : (
          <Image
            source={{ uri: reel.media_url }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        )}

        {/* Overlay pause */}
        {isPaused && (
          <View style={styles.pauseOverlay}>
            <Ionicons name="play" size={60} color="rgba(255,255,255,0.8)" />
          </View>
        )}
      </TouchableOpacity>

      {/* Gradient bas */}
      <View style={styles.gradient} />

      {/* Info bas gauche */}
      <View style={styles.bottomLeft}>
        <TouchableOpacity
          style={styles.authorRow}
          onPress={() => onProfile(reel.author?.id)}
        >
          {reel.author?.avatar_url ? (
            <Image source={{ uri: reel.author.avatar_url }} style={styles.reelAvatar} />
          ) : (
            <View style={[styles.reelAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {reel.author?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <Text style={styles.authorName}>@{reel.author?.username}</Text>
        </TouchableOpacity>

        {reel.caption ? (
          <Text style={styles.caption} numberOfLines={2}>{reel.caption}</Text>
        ) : null}
      </View>

      {/* Actions droite */}
      <View style={styles.rightActions}>

        {/* Like */}
        <TouchableOpacity style={styles.actionBtn} onPress={handleLike}>
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={30}
            color={isLiked ? '#FF4D6D' : '#FFF'}
          />
          <Text style={styles.actionCount}>{likes}</Text>
        </TouchableOpacity>

        {/* Commentaire */}
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => onComment(reel.id)}
        >
          <Ionicons name="chatbubble-outline" size={28} color="#FFF" />
          <Text style={styles.actionCount}>{reel.comments_count}</Text>
        </TouchableOpacity>

        {/* Mute */}
        {reel.media_type === 'video' && (
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => setIsMuted(m => !m)}
          >
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={26}
              color="#FFF"
            />
          </TouchableOpacity>
        )}

        {/* Profil */}
        <TouchableOpacity
          style={styles.profileBtn}
          onPress={() => onProfile(reel.author?.id)}
        >
          {reel.author?.avatar_url ? (
            <Image source={{ uri: reel.author.avatar_url }} style={styles.profileBtnAvatar} />
          ) : (
            <View style={[styles.profileBtnAvatar, styles.avatarFallback]}>
              <Text style={{ color: '#6C63FF', fontWeight: '700' }}>
                {reel.author?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View style={styles.followPlus}>
            <Ionicons name="add" size={12} color="#FFF" />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function ReelsScreen() {
  const [reels,       setReels]       = useState<Reel[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading,   setIsLoading]   = useState(true);
  const [page,        setPage]        = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadReels(1, true);
  }, []);

  // const loadReels = async (pageNum = 1, reset = false) => {
  //   try {
  //     const { data } = await api.get(
  //       `/feed/global?page=${pageNum}&limit=10`
  //     );
  //     // Filtrer seulement les vidéos et images hautes
  //     const items = data.posts;
  //     if (reset) {
  //       setReels(items);
  //     } else {
  //       setReels(prev => [...prev, ...items]);
  //     }
  //     setPage(pageNum + 1);
  //   } catch {}
  //   finally {
  //     setIsLoading(false);
  //   }
  // };
  const loadReels = async (pageNum = 1, reset = false) => {
  try {
    // Charger plus de posts pour avoir assez de vidéos
    const { data } = await api.get(
      `/feed/global?page=${pageNum}&limit=30`
    );

    // Garder seulement les vidéos
    const videosOnly = data.posts.filter(
      (p: any) => p.media_type === 'video'
    );

    if (reset) {
      setReels(videosOnly);
    } else {
      setReels(prev => [...prev, ...videosOnly]);
    }

    setPage(pageNum + 1);

    // si ton API retourne has_more
    setHasMore(data.has_more);

  } catch {
    if (reset) setReels([]);
  } finally {
    setIsLoading(false);
  }
};
  const handleLike = useCallback(async (postId: string) => {
    try {
      await api.post(`/posts/${postId}/like`);
    } catch {}
  }, []);

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      setActiveIndex(viewableItems[0].index ?? 0);
    }
  }, []);

  const viewConfigRef = useRef({
    itemVisiblePercentThreshold: 50,
  });

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color="#6C63FF" size="large" />
      </View>
    );
  }

return (
  <View style={styles.container}>

    {reels.length === 0 && !isLoading && (
      <View style={styles.emptyReels}>
        <Ionicons
          name="videocam-outline"
          size={64}
          color="#2A2A3A"
        />

        <Text style={styles.emptyText}>
          Aucune vidéo disponible
        </Text>

        <Text style={styles.emptySubText}>
          Publie des vidéos pour les voir ici
        </Text>
      </View>
    )}

    {reels.length > 0 && (
      <FlatList
        data={reels}
        keyExtractor={item => item.id}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={H}
        snapToAlignment="start"
        decelerationRate="fast"
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewConfigRef.current}
        onEndReached={() => {
          if (hasMore) {
            loadReels(page);
          }
        }}
        onEndReachedThreshold={0.5}
        renderItem={({ item, index }) => (
          <ReelItem
            reel={item}
            isActive={index === activeIndex}
            onLike={handleLike}
            onComment={(id) => router.push(`/post/${id}` as any)}
            onProfile={(id) =>
              id && router.push(`/profile/${id}` as any)
            }
          />
        )}
      />
    )}

  </View>
);}
const styles = StyleSheet.create({
  container:       { flex: 1, backgroundColor: '#000' },
  reelContainer:   { width: W, height: H, backgroundColor: '#000' },
  gradient:        { position: 'absolute', bottom: 0, left: 0, right: 0, height: 200, backgroundColor: 'transparent' },
  pauseOverlay:    { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.3)' },
  bottomLeft:      { position: 'absolute', bottom: 100, left: 16, right: 80, gap: 8 },
  authorRow:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reelAvatar:      { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: '#FFF' },
  avatarFallback:  { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:    { color: '#6C63FF', fontWeight: '700', fontSize: 14 },
  authorName:      { color: '#FFF', fontWeight: '700', fontSize: 15, textShadowColor: '#000', textShadowRadius: 4 },
  caption:         { color: '#FFF', fontSize: 14, lineHeight: 20, textShadowColor: '#000', textShadowRadius: 4 },
  rightActions:    { position: 'absolute', bottom: 100, right: 12, gap: 20, alignItems: 'center' },
  actionBtn:       { alignItems: 'center', gap: 4 },
  actionCount:     { color: '#FFF', fontSize: 12, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 4 },
  profileBtn:      { position: 'relative' },
  profileBtnAvatar:{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: '#FFF' },
  followPlus:      { position: 'absolute', bottom: -4, right: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
  emptyReels: {
  flex: 1,
  justifyContent: 'center',
  alignItems: 'center',
  gap: 12,
},

emptyText: {
  color: '#FFF',
  fontSize: 18,
  fontWeight: '700',
},

emptySubText: {
  color: '#555',
  fontSize: 14,
},
});