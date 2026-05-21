/**
 * store/notificationStore.ts
 * Store Zustand pour les notifications
 */
import { create } from 'zustand';
import api from '../services/api';

export interface Notification {
  id:              string;
  sender:          any;
  notif_type:      string;
  preview_text:    string;
  is_read:         boolean;
  post_id?:        string;
  conversation_id?: string;
  call_id?:        string;
  post?:           any;
  created_at:      string;
}

interface NotifState {
  notifications:  Notification[];
  unreadCount:    number;
  isLoading:      boolean;
  page:           number;
  hasMore:        boolean;

  // In-app banner
  bannerVisible:  boolean;
  bannerTitle:    string;
  bannerBody:     string;
  bannerIcon:     string;
  bannerNav:      string | null;
  bannerDuration: number;

  fetchNotifications:  (reset?: boolean) => Promise<void>;
  fetchUnreadCount:    () => Promise<void>;
  markAllRead:         () => Promise<void>;
  markOneRead:         (id: string) => Promise<void>;
  addNotification:     (notif: Notification) => void;
  showBanner:          (params: { title: string; body: string; icon?: string; navigateTo?: string | null; duration?: number }) => void;
  hideBanner:          () => void;
}

export const useNotificationStore = create<NotifState>((set, get) => ({
  notifications:  [],
  unreadCount:    0,
  isLoading:      false,
  page:           1,
  hasMore:        true,

  bannerVisible:  false,
  bannerTitle:    '',
  bannerBody:     '',
  bannerIcon:     'notifications',
  bannerNav:      null,
  bannerDuration: 6000,

  fetchNotifications: async (reset = false) => {
    const { page, isLoading } = get();
    if (isLoading) return;

    const currentPage = reset ? 1 : page;
    set({ isLoading: true });

    try {
      const { data } = await api.get(
        `/notifications/?page=${currentPage}&limit=20`
      );
      set(state => ({
        notifications: reset
          ? data.notifications
          : [...state.notifications, ...data.notifications],
        page:    currentPage + 1,
        hasMore: data.has_more,
      }));
    } catch {}
    finally {
      set({ isLoading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      const { data } = await api.get('/notifications/unread-count');
      set({ unreadCount: data.unread_count });
    } catch {}
  },

  markAllRead: async () => {
    try {
      await api.post('/notifications/mark-all-read');
      set(state => ({
        unreadCount:   0,
        notifications: state.notifications.map(n => ({ ...n, is_read: true })),
      }));
    } catch {}
  },

  markOneRead: async (id) => {
    try {
      await api.post(`/notifications/${id}/read`);
      set(state => ({
        notifications: state.notifications.map(n =>
          n.id === id ? { ...n, is_read: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch {}
  },

  addNotification: (notif) => {
    set(state => ({
      notifications: [notif, ...state.notifications],
      unreadCount:   state.unreadCount + 1,
    }));
  },

  showBanner: ({ title, body, icon = 'notifications', navigateTo = null, duration = 6000 }) => {
    set({
      bannerVisible:  true,
      bannerTitle:    title,
      bannerBody:     body,
      bannerIcon:     icon,
      bannerNav:      navigateTo?? null,
      bannerDuration: duration,
    });
  },

  hideBanner: () => set({ bannerVisible: false }),
}));