/**
 * store/notificationStore.ts
 * Gère les notifications in-app visibles
 */
import { create } from 'zustand';
import { useRouter } from 'expo-router';

interface NotifState {
  visible:        boolean;
  title:          string;
  body:           string;
  icon:           string;
  navigateTo:     string | null;
  unreadMessages: number;
  unreadNotifs:   number;

  showNotification: (params: {
    title:      string;
    body:       string;
    icon?:      string;
    navigateTo?: string;
  }) => void;

  hideNotification:     () => void;
  incrementMessages:    () => void;
  incrementNotifs:      () => void;
  resetMessages:        () => void;
  resetNotifs:          () => void;
}

export const useNotificationStore = create<NotifState>((set) => ({
  visible:        false,
  title:          '',
  body:           '',
  icon:           'notifications',
  navigateTo:     null,
  unreadMessages: 0,
  unreadNotifs:   0,

  showNotification: ({ title, body, icon = 'notifications', navigateTo = null }) => {
    set({ visible: true, title, body, icon, navigateTo });
  },

  hideNotification:  () => set({ visible: false }),
  incrementMessages: () => set(s => ({ unreadMessages: s.unreadMessages + 1 })),
  incrementNotifs:   () => set(s => ({ unreadNotifs: s.unreadNotifs + 1 })),
  resetMessages:     () => set({ unreadMessages: 0 }),
  resetNotifs:       () => set({ unreadNotifs: 0 }),
}));