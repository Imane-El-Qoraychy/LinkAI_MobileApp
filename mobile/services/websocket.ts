/**
 * services/websocket.ts
 * Service WebSocket pour la messagerie temps réel
 */
import * as SecureStore from 'expo-secure-store';
import { KEYS } from './api';

const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? 'ws://localhost:8000';

type Handler = (data: any) => void;

class WebSocketService {
  private ws:              WebSocket | null = null;
  private handlers:        Map<string, Set<Handler>> = new Map();
  private reconnectTimer:  ReturnType<typeof setTimeout> | null = null;
  private reconnectDelay = 3000;
  private isDisconnected = false;

  // ── Connexion ──────────────────────────────────────────────
  async connect(): Promise<void> {
    const token = await SecureStore.getItemAsync(KEYS.ACCESS_TOKEN);
    if (!token) return;

    this.isDisconnected = false;
    this._createSocket(token);
  }

  private _createSocket(token: string) {
    if (this.ws?.readyState === WebSocket.OPEN) return;

    this.ws = new WebSocket(`${WS_URL}/ws?token=${token}`);

    this.ws.onopen = () => {
      console.log('🟢 WebSocket connecté');
      this.reconnectDelay = 3000;
      this._emit('connected', {});
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this._emit(data.type, data);
        this._emit('*', data);
      } catch {}
    };

    this.ws.onerror = () => {
      console.log('❌ WebSocket erreur');
    };

    this.ws.onclose = (event) => {
      console.log('🔴 WS fermé — code:', event.code, 'raison:', event.reason);
      this._emit('disconnected', {});
      if (!this.isDisconnected) {
        this._scheduleReconnect(token);
      }
    };
  }

  private _scheduleReconnect(token: string) {
    this.reconnectTimer = setTimeout(() => {
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30000);
      this._createSocket(token);
    }, this.reconnectDelay);
  }

  // ── Déconnexion ────────────────────────────────────────────
  disconnect() {
    this.isDisconnected = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  // ── Envoi ──────────────────────────────────────────────────
  send(data: object): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
      return true;
    }
    return false;
  }

  sendMessage(payload: {
    conversation_id: string;
    msg_type:        'text' | 'image' | 'audio';
    content?:        string;
    media_url?:      string;
  }) {
    return this.send({ type: 'chat_message', ...payload });
  }

  sendTyping(conversation_id: string, recipient_id: string, is_typing: boolean) {
    return this.send({ type: 'typing', conversation_id, recipient_id, is_typing });
  }

  markAsRead(conversation_id: string) {
    return this.send({ type: 'message_read', conversation_id });
  }

  // ── Abonnement aux événements ──────────────────────────────
  on(type: string, handler: Handler): () => void {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, new Set());
    }
    this.handlers.get(type)!.add(handler);
    return () => this.handlers.get(type)?.delete(handler);
  }

  private _emit(type: string, data: any) {
    this.handlers.get(type)?.forEach(h => h(data));
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

export const wsService = new WebSocketService();