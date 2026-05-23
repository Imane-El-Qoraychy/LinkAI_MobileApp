import { create } from 'zustand';
import api from '../services/api';
import { wsService } from '../services/websocket';

interface Message {
  id:              string;
  conversation_id: string;
  sender:          any;
  sender_id?:      string;
  msg_type:        string;
  content:         string | null;
  media_url:       string | null;
  status:          string;
  created_at:      string;
}

interface Conversation {
  id:           string;
  other_user:   any;
  last_message: any;
  unread_count: number;
  updated_at:   string;
}

interface ChatState {
  conversations:          Conversation[];
  messages:               Record<string, Message[]>;
  activeConversationId:   string | null;
  isLoadingConversations: boolean;
  isLoadingMessages:      boolean;
  totalUnread:            number;
  typingUsers:            Record<string, boolean>;

  fetchConversations:     () => Promise<void>;
  fetchMessages:          (id: string) => Promise<void>;
  sendMessage:            (convId: string, payload: Partial<Message>) => void;
  setActiveConversation:  (id: string | null) => void;
  handleIncomingMessage:  (data: any) => void;
  handleMessageDeleted:   (data: any) => void;
  handleConvDeleted:      (data: any) => void;
  handleTyping:           (data: any) => void;
  deleteMessage:          (convId: string, msgId: string) => Promise<void>;
  deleteConversation:     (convId: string) => Promise<void>;
  computeTotalUnread:     () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  conversations:          [],
  messages:               {},
  activeConversationId:   null,
  isLoadingConversations: false,
  isLoadingMessages:      false,
  totalUnread:            0,
  typingUsers:            {},

  computeTotalUnread: () => {
    const total = get().conversations.reduce(
      (sum, c) => sum + (c.unread_count ?? 0), 0
    );
    set({ totalUnread: total });
  },

  fetchConversations: async () => {
    set({ isLoadingConversations: true });
    try {
      const { data } = await api.get('/messages/conversations');
      set({ conversations: data });
      get().computeTotalUnread();
    } finally {
      set({ isLoadingConversations: false });
    }
  },

  fetchMessages: async (conversationId) => {
    set({ isLoadingMessages: true });
    try {
      const { data } = await api.get(
        `/messages/conversations/${conversationId}/messages`
      );
      set(state => ({
        messages: { ...state.messages, [conversationId]: data },
        // Reset unread pour cette conversation
        conversations: state.conversations.map(c =>
          c.id === conversationId ? { ...c, unread_count: 0 } : c
        ),
      }));
      get().computeTotalUnread();
      wsService.markAsRead(conversationId);
    } finally {
      set({ isLoadingMessages: false });
    }
  },

  sendMessage: (conversationId, payload) => {
    const tempMessage: Message = {
      id:              `temp_${Date.now()}`,
      conversation_id: conversationId,
      sender:          null,
      msg_type:        payload.msg_type ?? 'text',
      content:         payload.content ?? null,
      media_url:       payload.media_url ?? null,
      status:          'sent',
      created_at:      new Date().toISOString(),
    };

    set(state => ({
      messages: {
        ...state.messages,
        [conversationId]: [
          ...(state.messages[conversationId] ?? []),
          tempMessage,
        ],
      },
    }));

    wsService.sendMessage({
      conversation_id: conversationId,
      msg_type:        (payload.msg_type ?? 'text') as any,
      content:         payload.content ?? undefined,
      media_url:       payload.media_url ?? undefined,
    });
  },

  setActiveConversation: (id) => {
    set({ activeConversationId: id });
    if (id) {
      // Reset unread immédiatement
      set(state => ({
        conversations: state.conversations.map(c =>
          c.id === id ? { ...c, unread_count: 0 } : c
        ),
      }));
      get().computeTotalUnread();
    }
  },

  handleIncomingMessage: (data) => {
    const message: Message = data.message;
    const convId           = message.conversation_id;
    const activeId         = get().activeConversationId;

    set(state => {
      const existing = state.messages[convId] ?? [];
      const updated  = existing.filter(
        m => !m.id.startsWith('temp_') || m.content !== message.content
      );

      return {
        messages: { ...state.messages, [convId]: [...updated, message] },
        conversations: state.conversations.map(c => {
          if (c.id !== convId) return c;
          const isActive  = activeId === convId;
          const newUnread = isActive ? 0 : (c.unread_count ?? 0) + 1;
          return {
            ...c,
            last_message:  { text: message.content ?? `[${message.msg_type}]`, sender_id: message.sender?.id },
            unread_count:  newUnread,
            updated_at:    message.created_at,
          };
        }),
      };
    });
    get().computeTotalUnread();

    if (activeId === convId) {
      wsService.markAsRead(convId);
    }
  },

  handleMessageDeleted: ({ message_id, conversation_id }) => {
    set(state => ({
      messages: {
        ...state.messages,
        [conversation_id]: (state.messages[conversation_id] ?? []).filter(
          m => m.id !== message_id
        ),
      },
    }));
  },

  handleConvDeleted: ({ conversation_id }) => {
    set(state => ({
      conversations: state.conversations.filter(c => c.id !== conversation_id),
      messages:      Object.fromEntries(
        Object.entries(state.messages).filter(([k]) => k !== conversation_id)
      ),
    }));
    get().computeTotalUnread();
  },

  handleTyping: (data) => {
    set({ typingUsers: { [data.conversation_id]: data.is_typing } });
  },

  deleteMessage: async (convId, msgId) => {
    try {
      await api.delete(`/messages/messages/${msgId}`);
      get().handleMessageDeleted({ message_id: msgId, conversation_id: convId });
    } catch {
      throw new Error('Impossible de supprimer le message.');
    }
  },

  deleteConversation: async (convId) => {
    try {
      await api.delete(`/messages/conversations/${convId}`);
      get().handleConvDeleted({ conversation_id: convId });
    } catch {
      throw new Error('Impossible de supprimer la conversation.');
    }
  },
}));
