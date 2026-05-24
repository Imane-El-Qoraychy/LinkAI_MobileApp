/**
 * components/feed/PostCard.tsx
 * Carte d'un post dans le feed
 */
import { useThemeStore } from '../../store/themeStore';
import {
  View, Text, Image, TouchableOpacity,
  StyleSheet, Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFeedStore } from '../../store/feedStore';
import { Share } from 'react-native';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  post: {
    id: string;
    author: any;
    media_type: string;
    media_url: string;
    caption: string;
    hashtags: string[];
    likes_count: number;
    comments_count: number;
    is_liked: boolean;
    created_at: string;
  };
}

export default function PostCard({ post }: Props) {
  const { toggleLike } = useFeedStore();
  const router = useRouter();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  card:           { backgroundColor: colors.background, marginBottom: 12 },
  header:         { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  avatar:         { width: 38, height: 38, borderRadius: 19 },
  avatarFallback: { backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center' },
  avatarLetter:   { color: colors.primary, fontWeight: '700', fontSize: 16 },
  authorName:     { color: colors.text, fontWeight: '700', fontSize: 14 },
  username:       { color: colors.textMuted, fontSize: 12 },
  media:          { width: SCREEN_W, height: SCREEN_W, backgroundColor: colors.surface },
  actions:        { flexDirection: 'row', padding: 8, gap: 4 },
  actionBtn:      { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4 },
  count:          { color: colors.text, fontSize: 13 },
  captionBox:     { paddingHorizontal: 12, paddingBottom: 8 },
  caption:        { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
  captionAuthor:  { fontWeight: '700', color: colors.text },
  hashtags:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
  hashtag:        { color: colors.primary, fontSize: 13 },
});
  // Remplace le bouton share
  const handleShare = async () => {
    try {
      await Share.share({
        message: post.caption
          ? `${post.caption}\n\nVoir sur LinkAI`
          : 'Regarde ce post sur LinkAI !',
        url: post.media_url,
        title: 'LinkAI',
      });
    } catch (e) {
      console.log('Erreur share:', e);
    }
  };

  const authorName = post.author?.display_name ?? post.author?.username ?? '?';

  return (
    <View style={styles.card}>

      {/* ── Header auteur ── */}
      <TouchableOpacity
        style={styles.header}
        onPress={() => post.author?.id && router.push(`/profile/${post.author.id}` as any)}
      >
        {post.author?.avatar_url ? (
          <Image source={{ uri: post.author.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>
              {authorName[0].toUpperCase()}
            </Text>
          </View>
        )}
        <View>
          <Text style={styles.authorName}>{authorName}</Text>
          <Text style={styles.username}>@{post.author?.username}</Text>
        </View>
      </TouchableOpacity>

      {/* ── Image ── */}
      <Image
        source={{ uri: post.media_url }}
        style={styles.media}
        resizeMode="cover"
      />

      {/* ── Actions ── */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => {toggleLike(post.id);
            router.push(`/post/likes/${post.id}` as any);
          }}
        >
          <Ionicons
            name={post.is_liked ? 'heart' : 'heart-outline'}
            size={26}
            color={post.is_liked ? '#FF4D6D' : '{colors.text}'}
          />
          <Text style={styles.count}>{post.likes_count}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn}
            onPress={() => router.push(`/post/${post.id}` as any)}
         >
            <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
            <Text style={styles.count}>{post.comments_count}</Text>
        </TouchableOpacity>

        {/* // Bouton share */}
        <TouchableOpacity style={styles.actionBtn} onPress={handleShare}>
          <Ionicons name="paper-plane-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {/* ── Légende ── */}
      {post.caption ? (
        <View style={styles.captionBox}>
          <Text style={styles.caption}>
            <Text style={styles.captionAuthor}>{authorName} </Text>
            {post.caption}
          </Text>
        </View>
      ) : null}

      {/* ── Hashtags ── */}
      {post.hashtags?.length > 0 && (
        <View style={styles.hashtags}>
          {post.hashtags.map(tag => (
            <Text key={tag} style={styles.hashtag}>#{tag}</Text>
          ))}
        </View>
      )}


    </View>
  );
}

const styles = StyleSheet.create({
  card:           { backgroundColor: '#0A0A0F', marginBottom: 12 },
  header:         { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  avatar:         { width: 38, height: 38, borderRadius: 19 },
  avatarFallback: { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:   { color: '#6C63FF', fontWeight: '700', fontSize: 16 },
  authorName:     { color: '#FFF', fontWeight: '700', fontSize: 14 },
  username:       { color: '#555', fontSize: 12 },
  media:          { width: SCREEN_W, height: SCREEN_W, backgroundColor: '#16161E' },
  actions:        { flexDirection: 'row', padding: 8, gap: 4 },
  actionBtn:      { flexDirection: 'row', alignItems: 'center', padding: 6, gap: 4 },
  count:          { color: '#FFF', fontSize: 13 },
  captionBox:     { paddingHorizontal: 12, paddingBottom: 8 },
  caption:        { color: '#CCC', fontSize: 14, lineHeight: 20 },
  captionAuthor:  { fontWeight: '700', color: '#FFF' },
  hashtags:       { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 12, gap: 6 },
  hashtag:        { color: '#6C63FF', fontSize: 13 },
});