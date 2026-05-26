/**
 * app/tabs/reels.tsx — Version finale corrigée
 */
import {
  useState, useEffect, useRef, useCallback,
} from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  StyleSheet, Dimensions, Image, ActivityIndicator,
  Animated, TextInput, Modal, KeyboardAvoidingView,
  Platform, Share, ScrollView,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Video, ResizeMode, AVPlaybackStatus } from 'expo-av';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

const { width: W, height: H } = Dimensions.get('window');

// ── Share Sheet ──────────────────────────────────────────
function ShareSheet({
  visible,
  reel,
  onClose,
}: {
  visible: boolean;
  reel:    any;
  onClose: () => void;
}) {
  
  const [following,  setFollowing]  = useState<any[]>([]);
  const [isLoading,  setIsLoading]  = useState(false);
  const [sentTo,     setSentTo]     = useState<Set<string>>(new Set());
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!visible) {
      setSentTo(new Set());
      setSelectedUser(null);
      setMessage('');
    }
  }, [visible]);
  useEffect(() => {
    if (visible) loadFollowing();
  }, [visible]);

  const loadFollowing = async () => {
    setIsLoading(true);
    try {
      const { data: me } = await api.get('/users/me');
      const { data }     = await api.get(`/users/${me.id}/following`);
      setFollowing(data);
    } catch {
      setFollowing([]);
    } finally {
      setIsLoading(false);
    }
  };

  const sendToUser = async (userId: string, customMessage?: string) => {
  if (sentTo.has(userId)) return;

  try {
    const { data: conv } = await api.post(
      `/messages/conversations/${userId}/start`
    );

    await api.post(
      `/messages/conversations/${conv.id}/messages`,
      {
        msg_type: 'text',
        content:
          customMessage?.trim()
            ? `🎬 Reel partagé\n${reel.media_url}\n${customMessage}`
            : `🎬 Reel partagé\n${reel.media_url}\n${reel.caption ?? ''}`,
      }
    );

    setSentTo(prev => new Set([...prev, userId]));
  } catch {}
};

  const handleNativeShare = async () => {
    try {
      await Share.share({
        message: reel.caption
          ? `${reel.caption}\n\nVoir sur LinkAI`
          : 'Regarde ce Reel sur LinkAI !',
        url: reel.media_url,
      });
    } catch {}
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.shareOverlay}
        activeOpacity={1}
        onPress={onClose}
      />
      <KeyboardAvoidingView
        style={styles.shareSheet}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle}>Partager</Text>

        {/* Preview du reel */}
        <View style={styles.sharePreview}>
          <Image
            source={{ uri: reel?.media_url }}
            style={styles.shareThumb}
            resizeMode="cover"
          />
          <Text style={styles.shareCaption} numberOfLines={2}>
            {reel?.caption ?? 'Reel LinkAI'}
          </Text>
        </View>

        {/* Abonnés */}
        <Text style={styles.shareSectionTitle}>Envoyer à</Text>
        {isLoading ? (
          <ActivityIndicator color="#6C63FF" style={{ marginVertical: 16 }} />
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.shareUsersList}
          >
            {following.map(u => (
              <TouchableOpacity
                key={u.id}
                style={styles.shareUserItem}
                onPress={() => setSelectedUser(u)}
              >
                <View style={styles.shareAvatarWrapper}>
                  {u.avatar_url ? (
                    <Image source={{ uri: u.avatar_url }} style={styles.shareAvatar} />
                  ) : (
                    <View style={[styles.shareAvatar, styles.avatarFallback]}>
                      <Text style={styles.avatarLetter}>
                        {u.display_name?.[0]?.toUpperCase() ?? '?'}
                      </Text>
                    </View>
                  )}
                  {sentTo.has(u.id) && (
                    <View style={styles.sentBadge}>
                      <Ionicons name="checkmark" size={12} color="#FFF" />
                    </View>
                  )}
                </View>
                <Text style={styles.shareUserName} numberOfLines={1}>
                  {u.display_name ?? u.username}
                </Text>
              </TouchableOpacity>
            ))}
            {following.length === 0 && (
              <Text style={styles.noFollowing}>
                Pas d'abonnements pour l'instant
              </Text>
            )}
          </ScrollView>
        )}

        {/* Options natives */}
        <Text style={styles.shareSectionTitle}>Autres options</Text>
        <View style={styles.shareNativeRow}>
          {[
            { icon: 'logo-whatsapp',  label: 'WhatsApp',  color: '#25D366' },
            { icon: 'bluetooth',      label: 'Bluetooth', color: '#0082FC' },
            { icon: 'mail-outline',   label: 'Email',     color: '#888' },
            { icon: 'copy-outline',   label: 'Copier',    color: '#6C63FF' },
            { icon: 'share-outline',  label: 'Plus',      color: '#FFF' },
          ].map(({ icon, label, color }) => (
            <TouchableOpacity
              key={label}
              style={styles.shareNativeItem}
              onPress={handleNativeShare}
            >
              <View style={[styles.shareNativeIcon, { backgroundColor: color + '22' }]}>
                <Ionicons name={icon as any} size={22} color={color} />
              </View>
              <Text style={styles.shareNativeLabel}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        
        {selectedUser && (
          <View style={styles.messageBox}>
            <Text style={{ color: '#FFF', marginBottom: 6 }}>
              Envoyer à @{selectedUser.username}
            </Text>

            <TextInput
              value={message}
              onChangeText={setMessage}
              placeholder="Écrire un message..."
              placeholderTextColor="#666"
              style={styles.messageInput}
            />

            <TouchableOpacity
              style={styles.sendBtn}
              onPress={async () => {
                if (!selectedUser) return;

                await sendToUser(selectedUser.id, message);

                setMessage('');
                setSelectedUser(null);
              }}
            >
              <Text style={{ color: '#FFF', fontWeight: '700' }}>
                Envoyer
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── Comments Sheet ────────────────────────────────────────
function CommentsSheet({
  postId,
  visible,
  onClose,
  onCountChange,
}: {
  postId:         string;
  visible:        boolean;
  onClose:        () => void;
  onCountChange:  (delta: number) => void;
}) {
  const { user }                    = useAuthStore();
  const [comments,  setComments]    = useState<any[]>([]);
  const [text,      setText]        = useState('');
  const [isLoading, setIsLoading]   = useState(false);
  const [isSending, setIsSending]   = useState(false);

  useEffect(() => {
    if (visible && postId) {
      setComments([]);
      loadComments();
    }
  }, [visible, postId]);

  const loadComments = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get(`/posts/${postId}/comments`);
      setComments(data);
    } catch {}
    finally { setIsLoading(false); }
  };

  const handleSend = async () => {
    if (!text.trim() || isSending) return;
    const content = text.trim();
    setText('');
    setIsSending(true);
    try {
      const { data } = await api.post(
        `/posts/${postId}/comments`,
        { content }
      );
      setComments(prev => [...prev, data]);
      onCountChange(1);  // ← incrémenter le compteur dans le reel
    } catch {
      setText(content);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.commentsOverlay}
        activeOpacity={1}
        onPress={onClose}
      />
      <KeyboardAvoidingView
        style={styles.commentsSheet}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheetHandle} />
        <Text style={styles.sheetTitle}>
          {comments.length} commentaire{comments.length !== 1 ? 's' : ''}
        </Text>

        {isLoading ? (
          <ActivityIndicator color="#6C63FF" style={{ marginVertical: 20 }} />
        ) : (
          <FlatList
            data={comments}
            keyExtractor={item => item.id}
            style={{ maxHeight: H * 0.38 }}
            renderItem={({ item }) => (
              <View style={styles.commentItem}>
                {item.author?.avatar_url ? (
                  <Image
                    source={{ uri: item.author.avatar_url }}
                    style={styles.commentAvatar}
                  />
                ) : (
                  <View style={[styles.commentAvatar, styles.avatarFallback]}>
                    <Text style={styles.avatarLetter}>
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
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.noComments}>
                <Text style={styles.noCommentsText}>Soyez le premier !</Text>
              </View>
            }
          />
        )}

        <View style={styles.commentInputRow}>
          {user?.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.commentInputAvatar} />
          ) : (
            <View style={[styles.commentInputAvatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {user?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <TextInput
            style={styles.commentInput}
            placeholder="Ajouter un commentaire..."
            placeholderTextColor="#555"
            value={text}
            onChangeText={setText}
            returnKeyType="send"
            onSubmitEditing={handleSend}
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!text.trim() || isSending}
            style={[styles.commentSendBtn, !text.trim() && { opacity: 0.4 }]}
          >
            {isSending
              ? <ActivityIndicator size="small" color="#6C63FF" />
              : <Ionicons name="send" size={20} color="#6C63FF" />
            }
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ── ReelItem ──────────────────────────────────────────────
function ReelItem({
  reel,
  isActive,
  onLike,
  onOpenComments,
  onOpenShare,
  onCountChange,
  isMuted,
  setIsMuted,
}: {
  reel:           any;
  isActive:       boolean;
  onLike:         (id: string) => void;
  onOpenComments: (postId: string) => void;
  onOpenShare:    (reel: any) => void;
  onCountChange:  (postId: string, delta: number) => void;
  isMuted: boolean;
  setIsMuted: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const router     = useRouter();
  const { user }   = useAuthStore();
  const videoRef   = useRef<Video>(null);
  const heartAnim  = useRef(new Animated.Value(0)).current;
  const lastTap    = useRef<number>(0);

  //const [isMuted,   setIsMuted]   = useState(false);
  const [isPaused,  setIsPaused]  = useState(false);
  const [isLiked,   setIsLiked]   = useState(reel.is_liked);
  const [likes,     setLikes]     = useState(reel.likes_count);
  const [comments,  setComments]  = useState(reel.comments_count);
  const [showHeart, setShowHeart] = useState(false);
  const [showMenu,  setShowMenu]  = useState(false);

  // Sync compteur commentaires depuis parent
  useEffect(() => {
    setComments(reel.comments_count);
  }, [reel.comments_count]);
  // Sync son
  useEffect(() => {
  if (!isActive) {
      setIsPaused(false);
    }
  }, [isActive]);
  // ── Play/Pause selon isActive ──────────────────────────
  useEffect(() => {
    if (!videoRef.current) return;
    try {
      if (isActive && !isPaused) {
        videoRef.current.setPositionAsync(0).catch(() => {});
        videoRef.current.playAsync().catch(() => {});
      } else {
        videoRef.current.stopAsync().catch(() => {});
      }
    } catch {}
  }, [isActive, isPaused]);

  // ── Double tap like ────────────────────────────────────
  const handleTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 300) {
      if (!isLiked) {
        setIsLiked(true);
        setLikes((l: number) => l + 1);
        onLike(reel.id);
      }
      setShowHeart(true);
      heartAnim.setValue(0);
      Animated.sequence([
        Animated.spring(heartAnim, {
          toValue: 1, useNativeDriver: true, tension: 100, friction: 5,
        }),
        Animated.delay(400),
        Animated.timing(heartAnim, {
          toValue: 0, duration: 300, useNativeDriver: true,
        }),
      ]).start(() => setShowHeart(false));
    }
    lastTap.current = now;
  };

  const handleLike = () => {
    const newLiked = !isLiked;
    setIsLiked(newLiked);
    setLikes((l: number) => l + (newLiked ? 1 : -1));
    onLike(reel.id);
  };

  const handleCommentAdded = () => {
    setComments((c: number) => c + 1);
    onCountChange(reel.id, 1);
  };

  return (
    <View style={styles.reelContainer}>

      {/* ── Vidéo ── */}
      <TouchableOpacity
        style={StyleSheet.absoluteFill}
        //onPress={() => setIsPaused(p => !p)}
        onPress={() => {
          setIsPaused(p => !p);
        }}
        activeOpacity={1}
      >
        <Video
          ref={videoRef}
          source={{ uri: reel.media_url }}
          style={[StyleSheet.absoluteFill, { top: 0 }]}
          resizeMode={ResizeMode.COVER}
          isLooping
          isMuted={isMuted}
          shouldPlay={isActive && !isPaused}
        />
        {/* Pause indicator */}
      
        {isPaused && isActive && (
          <View style={styles.pauseIndicator} pointerEvents="none">
            <Ionicons name="play" size={70} color="rgba(255,255,255,0.8)" />
          </View>
        )}
        </TouchableOpacity>
        {/* bouton son TOUJOURS cliquable */}
        {/* <View style={styles.soundBtn}>
          <TouchableOpacity
            onPress={() => setIsMuted(m => !m)}
            style={{
              marginTop: 10,
              backgroundColor: 'rgba(0,0,0,0.4)',
              padding: 10,
              borderRadius: 25,
            }}
          >
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={18}
              color="#FFF"
            />
          </TouchableOpacity>
        </View> */}
        {/* <TouchableOpacity
          style={styles.soundBtn}
          activeOpacity={0.8}
          onPress={() => {
            setIsMuted(m => !m);
          }}
        >
          <View style={styles.soundBtnInner}>
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={20}
              color="#FFF"
            />
          </View>
        </TouchableOpacity> */}
        {isActive && (
        <TouchableOpacity
            style={[
              styles.soundBtn,
              { opacity: isPaused ? 1 : 0 }
            ]}
            activeOpacity={0.8}
            onPress={() => setIsMuted(m => !m)}
            // pointerEvents={isPaused ? 'auto' : ('none' as any)}
          >
            <View style={styles.soundBtnInner}>
              <Ionicons
                name={isMuted ? 'volume-mute' : 'volume-high'}
                size={20}
                color="#FFF"
              />
            </View>
          </TouchableOpacity>
        )}

      {/* Gradient */}
      <View style={styles.reelGradientTop}    pointerEvents="none" />
      <View style={styles.reelGradientBottom} pointerEvents="none" />

      {/* ── Animation cœur ── */}
      {showHeart && (
        <Animated.View
          style={[styles.heartAnim, {
            opacity:   heartAnim,
            transform: [{
              scale: heartAnim.interpolate({
                inputRange:  [0, 0.5, 1],
                outputRange: [0.3, 1.4, 1],
              }),
            }],
          }]}
          pointerEvents="none"
        >
          <Ionicons name="heart" size={90} color="#FF4D6D" />
        </Animated.View>
      )}

      {/* ── Pause indicator ── */}
    

      {/* ── Info bas gauche ── */}
      <View style={styles.reelBottomLeft} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.reelAuthorRow}
          onPress={() => reel.author?.id && router.push(`/profile/${reel.author.id}` as any)}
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
          
          <Text style={styles.reelAuthorName}>@{reel.author?.username}</Text>
        </TouchableOpacity>
        
        {reel.caption ? (
          <Text style={styles.reelCaption} numberOfLines={2}>{reel.caption}</Text>
        ) : null}

        {reel.hashtags?.length > 0 && (
          <Text style={styles.reelHashtags} numberOfLines={1}>
            {reel.hashtags.map((t: string) => `#${t}`).join(' ')}
          </Text>
        )}

        {/* Mute en bas à gauche */}
        {/* <TouchableOpacity
          style={styles.muteBtn}
          onPress={() => setIsMuted(m => !m)}
        >
          <View style={styles.muteBtnInner}>
            <Ionicons
              name={isMuted ? 'volume-mute' : 'volume-high'}
              size={16}
              color="#FFF"
            />
          </View>
        </TouchableOpacity> */}
      </View>

      {/* ── Actions droite ── */}
      <View style={styles.reelRightActions}>

    

        {/* Like */}
        <TouchableOpacity style={styles.reelActionBtn} onPress={handleLike}>
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={34}
            color={isLiked ? '#FF4D6D' : '#FFF'}
          />
          <Text style={styles.reelActionCount}>{likes}</Text>
        </TouchableOpacity>

        {/* Commentaires */}
        <TouchableOpacity
          style={styles.reelActionBtn}
          onPress={() => {
            setIsPaused(true);
            onOpenComments(reel.id);
          }}
        >
          <Ionicons name="chatbubble-outline" size={32} color="#FFF" />
          <Text style={styles.reelActionCount}>{comments}</Text>
        </TouchableOpacity>

        {/* Partager */}
        <TouchableOpacity
          style={styles.reelActionBtn}
          onPress={() => {
            setIsPaused(true);
            onOpenShare(reel);
          }}
        >
          <Ionicons name="paper-plane-outline" size={30} color="#FFF" />
        </TouchableOpacity>

        {/* 3 points */}
        <TouchableOpacity
          style={styles.reelActionBtn}
          onPress={() => setShowMenu(true)}
        >
          <Ionicons name="ellipsis-horizontal" size={26} color="#FFF" />
        </TouchableOpacity>

        {/* Avatar auteur */}
        <TouchableOpacity
          style={styles.reelProfileBtn}
          onPress={() => reel.author?.id && router.push(`/profile/${reel.author.id}` as any)}
        >
          {reel.author?.avatar_url ? (
            <Image source={{ uri: reel.author.avatar_url }} style={styles.reelProfileAvatar} />
          ) : (
            <View style={[styles.reelProfileAvatar, styles.avatarFallback]}>
              <Text style={{ color: '#6C63FF', fontWeight: '700', fontSize: 12 }}>
                {reel.author?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View style={styles.reelFollowPlus}>
            <Ionicons name="add" size={10} color="#FFF" />
          </View>
        </TouchableOpacity>
      </View>

      {/* Menu 3 points */}
      <Modal
        visible={showMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={styles.menuSheet}>
            <View style={styles.sheetHandle} />

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                router.push(`/post/${reel.id}` as any);
              }}
            >
              <Ionicons name="open-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Voir le post</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setShowMenu(false);
                reel.author?.id && router.push(`/profile/${reel.author.id}` as any);
              }}
            >
              <Ionicons name="person-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Voir le profil</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => { setShowMenu(false); onOpenShare(reel); }}
            >
              <Ionicons name="share-outline" size={22} color="#FFF" />
              <Text style={styles.menuItemText}>Partager</Text>
            </TouchableOpacity>

            <View style={styles.menuDivider} />
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => setShowMenu(false)}
            >
              <Ionicons name="close-outline" size={22} color="#888" />
              <Text style={[styles.menuItemText, { color: '#888' }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

// ── Écran principal ───────────────────────────────────────
export default function ReelsScreen() {
  const [reels,        setReels]        = useState<any[]>([]);
  const [activeIndex,  setActiveIndex]  = useState(0);
  const [isLoading,    setIsLoading]    = useState(true);
  const [page,         setPage]         = useState(1);
  const [hasMore,      setHasMore]      = useState(true);
  const [isTabActive,  setIsTabActive]  = useState(true);
  const [commentsPost, setCommentsPost] = useState<string | null>(null);
  const [shareReel,    setShareReel]    = useState<any>(null);
  const [isMuted, setIsMuted] = useState(false);
  const insets     = useSafeAreaInsets();
  const loadingRef = useRef(false);

  // Stop au changement d'onglet
  useFocusEffect(
    useCallback(() => {
      setIsTabActive(true);
      setActiveIndex(prev => prev); // trigger re-render
      return () => {
        setIsTabActive(false);
      };
    }, [])
  );

  useEffect(() => {
    loadReels(1, true);
  }, []);

  const loadReels = async (pageNum = 1, reset = false) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const { data } = await api.get(`/feed/global?page=${pageNum}&limit=20`);
      const videos   = (data.posts as any[]).filter(p => p.media_type === 'video');
      setReels(prev => reset ? videos : [...prev, ...videos]);
      setPage(pageNum + 1);
      setHasMore(data.has_more);
    } catch {}
    finally {
      setIsLoading(false);
      loadingRef.current = false;
    }
  };

  const handleLike = useCallback(async (postId: string) => {
    try { await api.post(`/posts/${postId}/like`); } catch {}
  }, []);

  const handleCountChange = useCallback((postId: string, delta: number) => {
    setReels(prev => prev.map(r =>
      r.id === postId
        ? { ...r, comments_count: r.comments_count + delta }
        : r
    ));
  }, []);

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (viewableItems.length > 0 && isTabActive) {
      setActiveIndex(viewableItems[0].index ?? 0);
    }
  }, [isTabActive]);

  const viewConfigRef = useRef({ itemVisiblePercentThreshold: 60 });

  if (isLoading) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator color="#6C63FF" size="large" />
      </View>
    );
  }

  if (reels.length === 0) {
    return (
      <View style={styles.loaderContainer}>
        <Ionicons name="videocam-outline" size={64} color="#2A2A3A" />
        <Text style={styles.emptyText}>Aucune vidéo disponible</Text>
        <Text style={styles.emptySubText}>Publie des vidéos pour les voir ici</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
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
        onEndReached={() => hasMore && loadReels(page)}
        onEndReachedThreshold={0.3}
        renderItem={({ item, index }) => (
          <ReelItem
            reel={item}
            isActive={isTabActive && index === activeIndex}
            onLike={handleLike}
            onOpenComments={(postId) => {
              setCommentsPost(postId);
            }}
            onOpenShare={(r) => setShareReel(r)}
            onCountChange={handleCountChange}
            isMuted={isMuted}
            setIsMuted={setIsMuted}
          />
        )}
      />

      {/* Commentaires */}
      <CommentsSheet
        postId={commentsPost ?? ''}
        visible={!!commentsPost}
        onClose={() => {
          setCommentsPost(null);
        }}
        onCountChange={(delta) => {
          if (commentsPost) handleCountChange(commentsPost, delta);
        }}
      />

      {/* Partage */}
      <ShareSheet
        visible={!!shareReel}
        reel={shareReel}
        onClose={() => setShareReel(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container:           { flex: 1, backgroundColor: '#000' },
  loaderContainer:     { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', gap: 14 },
  emptyText:           { color: '#FFF', fontSize: 18, fontWeight: '700' },
  emptySubText:        { color: '#555', fontSize: 14 },
  reelContainer:       { width: W, height: H, backgroundColor: '#000', overflow: 'hidden' },
  reelGradientTop:     { position: 'absolute', top: 0, left: 0, right: 0, height: 100, backgroundColor: 'rgba(0,0,0,0.0)' },
  reelGradientBottom:  { position: 'absolute', bottom: 0, left: 0, right: 0, height: 280, backgroundColor: 'rgba(0,0,0,0.00)' },
  heartAnim:           { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  pauseIndicator:      { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center' },
  reelBottomLeft:      { position: 'absolute', bottom: 100, left: 14, right: 90, gap: 6 },
  reelAuthorRow:       { flexDirection: 'row', alignItems: 'center', gap: 8 },
  reelAvatar:          { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: '#FFF' },
  avatarFallback:      { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:        { color: '#6C63FF', fontWeight: '700', fontSize: 14 },
  reelAuthorName:      { color: '#FFF', fontWeight: '700', fontSize: 14, textShadowColor: '#000', textShadowRadius: 4 },
  reelCaption:         { color: '#EEE', fontSize: 13, lineHeight: 18, textShadowColor: '#000', textShadowRadius: 4 },
  reelHashtags:        { color: '#A78BFA', fontSize: 13 },
  muteBtn:             { marginTop: 8 },
  muteBtnInner:        { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  reelRightActions:    { position: 'absolute', bottom: 107, right: 10, gap: 18, alignItems: 'center' },
  reelActionBtn:       { alignItems: 'center', gap: 3 },
  reelActionCount:     { color: '#FFF', fontSize: 12, fontWeight: '600', textShadowColor: '#000', textShadowRadius: 3 },
  pauseBtn:            { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  reelProfileBtn:      { position: 'relative', marginTop: 7 },
  reelProfileAvatar:   { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, borderColor: '#FFF' },
  reelFollowPlus:      { position: 'absolute', bottom: -5, right: -5, width: 18, height: 18, borderRadius: 9, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center' },
  // Share sheet
  shareOverlay:        { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  shareSheet:          { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 30, borderWidth: 1, borderColor: '#2A2A3A' },
  sharePreview:        { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2A2A3A' },
  shareThumb:          { width: 52, height: 72, borderRadius: 8, backgroundColor: '#16161E' },
  shareCaption:        { flex: 1, color: '#CCC', fontSize: 13, lineHeight: 18 },
  shareSectionTitle:   { color: '#555', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  shareUsersList:      { paddingHorizontal: 16, gap: 16 },
  shareUserItem:       { alignItems: 'center', gap: 6, width: 70 },
  shareAvatarWrapper:  { position: 'relative' },
  shareAvatar:         { width: 56, height: 56, borderRadius: 28 },
  sentBadge:           { position: 'absolute', bottom: 0, right: 0, width: 20, height: 20, borderRadius: 10, backgroundColor: '#6C63FF', justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: '#1A1A2E' },
  shareUserName:       { color: '#CCC', fontSize: 11, textAlign: 'center' },
  noFollowing:         { color: '#555', fontSize: 13, paddingVertical: 16 },
  shareNativeRow:      { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },
  shareNativeItem:     { alignItems: 'center', gap: 6 },
  shareNativeIcon:     { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  shareNativeLabel:    { color: '#CCC', fontSize: 11 },
  // Comments sheet
  commentsOverlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  commentsSheet:       { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 16, borderWidth: 1, borderColor: '#2A2A3A' },
  sheetHandle:         { width: 40, height: 4, borderRadius: 2, backgroundColor: '#2A2A3A', alignSelf: 'center', marginTop: 10, marginBottom: 4 },
  sheetTitle:          { color: '#FFF', fontSize: 16, fontWeight: '700', textAlign: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#2A2A3A' },
  commentItem:         { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, gap: 10 },
  commentAvatar:       { width: 32, height: 32, borderRadius: 16, flexShrink: 0 },
  commentBubble:       { flex: 1, backgroundColor: '#16161E', borderRadius: 12, padding: 10 },
  commentAuthor:       { color: '#FFF', fontWeight: '700', fontSize: 13, marginBottom: 2 },
  commentText:         { color: '#CCC', fontSize: 14, lineHeight: 20 },
  noComments:          { alignItems: 'center', paddingVertical: 24 },
  noCommentsText:      { color: '#555', fontSize: 14 },
  commentInputRow:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#2A2A3A', gap: 8 },
  commentInputAvatar:  { width: 30, height: 30, borderRadius: 15 },
  commentInput:        { flex: 1, backgroundColor: '#16161E', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 14, color: '#FFF', borderWidth: 1, borderColor: '#2A2A3A' },
  commentSendBtn:      { padding: 8 },
  // Menu 3 points
  menuOverlay:         { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  menuSheet:           { backgroundColor: '#1A1A2E', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, borderWidth: 1, borderColor: '#2A2A3A' },
  menuItem:            { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 16 },
  menuItemText:        { fontSize: 16, color: '#FFF', fontWeight: '500' },
  menuDivider:         { height: 1, backgroundColor: '#2A2A3A', marginVertical: 4 },

soundBtn: {
  position: 'absolute',
  right: 177,
  bottom: 470,
  zIndex: 9999,
  elevation: 20,
},

soundBtnInner: {
  width: 36,
  height: 36,
  borderRadius: 23,
  backgroundColor: 'rgba(0,0,0,0.45)',
  justifyContent: 'center',
  alignItems: 'center',
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.2)',
},
messageBox: {
  marginTop: 10,
  marginHorizontal: 16,
  padding: 12,
  backgroundColor: '#16161E',
  borderRadius: 14,
  borderWidth: 1,
  borderColor: '#2A2A3A',
},

messageInput: {
  height: 44,
  borderRadius: 10,
  backgroundColor: '#0F0F1A',
  paddingHorizontal: 12,
  color: '#FFF',
  borderWidth: 1,
  borderColor: '#2A2A3A',
  marginBottom: 10,
},

sendBtn: {
  backgroundColor: '#6C63FF',
  paddingVertical: 10,
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
},
});