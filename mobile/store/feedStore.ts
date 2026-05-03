/**
 * store/feedStore.ts
 * Gère l'état des posts dans le feed
 */
import { create } from 'zustand';
import api from '../services/api';

interface Post {
  id: string;
  author: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string;
  };
  media_type: string;
  media_url: string;
  caption: string;
  hashtags: string[];
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  created_at: string;
}

interface FeedState {
  posts:      Post[];
  page:       number;
  hasMore:    boolean;
  isLoading:  boolean;
  isRefreshing: boolean;
  feedType:   'global' | 'following';

  fetchFeed:    (reset?: boolean) => Promise<void>;
  toggleLike:   (postId: string) => void;
  setFeedType:  (type: 'global' | 'following') => void;
}

export const useFeedStore = create<FeedState>((set, get) => ({
  posts:        [],
  page:         1,
  hasMore:      true,
  isLoading:    false,
  isRefreshing: false,
  feedType:     'global',

  setFeedType: (type) => {
    set({ feedType: type, posts: [], page: 1, hasMore: true });
    get().fetchFeed(true);
  },

  fetchFeed: async (reset = false) => {
    const { page, isLoading, feedType } = get();
    if (isLoading) return;

    const currentPage = reset ? 1 : page;

    set(reset
      ? { isRefreshing: true, isLoading: true }
      : { isLoading: true }
    );

    try {
      const { data } = await api.get(
        `/feed/${feedType}?page=${currentPage}&limit=20`
      );

      set(state => ({
        posts:    reset ? data.posts : [...state.posts, ...data.posts],
        page:     currentPage + 1,
        hasMore:  data.has_more,
        isLoading:    false,
        isRefreshing: false,
      }));
    } catch {
      set({ isLoading: false, isRefreshing: false });
    }
  },

  toggleLike: (postId) => {
    // Mise à jour optimiste — on change l'état AVANT la réponse du serveur
    // Si le serveur échoue → on annule
    set(state => ({
      posts: state.posts.map(post =>
        post.id === postId
          ? {
              ...post,
              is_liked:    !post.is_liked,
              likes_count: post.likes_count + (post.is_liked ? -1 : 1),
            }
          : post
      ),
    }));

    // Appel API en arrière-plan
    api.post(`/posts/${postId}/like`).catch(() => {
      // Annuler si erreur
      set(state => ({
        posts: state.posts.map(post =>
          post.id === postId
            ? {
                ...post,
                is_liked:    !post.is_liked,
                likes_count: post.likes_count + (post.is_liked ? -1 : 1),
              }
            : post
        ),
      }));
    });
  },
}));