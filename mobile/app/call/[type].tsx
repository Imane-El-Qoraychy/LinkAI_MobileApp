/**
 * app/call/[type].tsx
 * Écran d'appel audio/vidéo
 */
import { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, Alert, Image,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export default function CallScreen() {
  const params   = useLocalSearchParams<{
    userId?:   string;
    callType?: string;
    callId?:   string;
    channel?:  string;
  }>();

  const { user } = useAuthStore();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();

  const [callStatus, setCallStatus] = useState<'calling'|'connected'|'ended'>('calling');
  const [isMuted,    setIsMuted]    = useState(false);
  const [isSpeaker,  setIsSpeaker]  = useState(true);
  const [duration,   setDuration]   = useState(0);
  const [otherUser,  setOtherUser]  = useState<any>(null);
  const [callId,     setCallId]     = useState<string>('');

  const isVideo    = params.callType === 'video';
  const isIncoming = !!params.callId;

  useEffect(() => {
    if (params.userId) loadUser(params.userId);
    if (!isIncoming)   initiateCall();
    else {
      setCallId(params.callId!);
      // Simuler connexion après 2 secondes
      setTimeout(() => setCallStatus('connected'), 2000);
    }
  }, []);

  // Timer de durée
  useEffect(() => {
    if (callStatus !== 'connected') return;
    const timer = setInterval(() => setDuration(d => d + 1), 1000);
    return () => clearInterval(timer);
  }, [callStatus]);

  const loadUser = async (userId: string) => {
    try {
      const { data } = await api.get(`/users/${userId}`);
      setOtherUser(data);
    } catch {}
  };

  const initiateCall = async () => {
    if (!params.userId) return;
    try {
      const { data } = await api.post('/calls/initiate', {
        recipient_id: params.userId,
        call_type:    params.callType ?? 'audio',
      });
      setCallId(data.id);
      loadUser(params.userId);
      // En dev sans Agora → simuler connexion après 3 secondes
      setTimeout(() => setCallStatus('connected'), 3000);
    } catch {
      Alert.alert('Erreur', 'Impossible d\'initier l\'appel.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    }
  };

  const endCall = async () => {
    if (callId) {
      await api.post(`/calls/${callId}/end`, {
        call_id: callId,
        duration_seconds: duration,
      }).catch(() => {});
    }
    setCallStatus('ended');
    setTimeout(() => router.back(), 800);
  };

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Infos appelant */}
      <View style={styles.callerSection}>
        {otherUser?.avatar_url ? (
          <Image source={{ uri: otherUser.avatar_url }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarLetter}>
              {otherUser?.display_name?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
        )}

        <Text style={styles.callerName}>
          {otherUser?.display_name ?? '...'}
        </Text>

        <Text style={styles.callStatus}>
          {callStatus === 'calling'
            ? (isIncoming ? 'Appel entrant...' : 'Appel en cours...')
            : callStatus === 'connected'
            ? formatDuration(duration)
            : 'Appel terminé'}
        </Text>

        <View style={styles.callTypeBadge}>
          <Ionicons
            name={isVideo ? 'videocam' : 'call'}
            size={14}
            color="#FFF"
          />
          <Text style={styles.callTypeText}>
            {isVideo ? 'Appel vidéo' : 'Appel audio'}
          </Text>
        </View>
      </View>

      {/* Contrôles */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.controlRow}>
          <TouchableOpacity
            style={styles.controlBtn}
            onPress={() => setIsMuted(!isMuted)}
          >
            <View style={[styles.controlIcon, isMuted && styles.controlIconActive]}>
              <Ionicons
                name={isMuted ? 'mic-off' : 'mic'}
                size={24}
                color={isMuted ? '#FF6B6B' : '#FFF'}
              />
            </View>
            <Text style={styles.controlLabel}>
              {isMuted ? 'Micro off' : 'Micro'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.controlBtn}
            onPress={() => setIsSpeaker(!isSpeaker)}
          >
            <View style={[styles.controlIcon, !isSpeaker && styles.controlIconActive]}>
              <Ionicons
                name={isSpeaker ? 'volume-high' : 'volume-mute'}
                size={24}
                color="#FFF"
              />
            </View>
            <Text style={styles.controlLabel}>
              {isSpeaker ? 'HP activé' : 'HP coupé'}
            </Text>
          </TouchableOpacity>

          {isVideo && (
            <TouchableOpacity style={styles.controlBtn}>
              <View style={styles.controlIcon}>
                <Ionicons name="camera-reverse-outline" size={24} color="#FFF" />
              </View>
              <Text style={styles.controlLabel}>Retourner</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bouton raccrocher */}
        <TouchableOpacity style={styles.hangupBtn} onPress={endCall}>
          <Ionicons
            name="call"
            size={30}
            color="#FFF"
            style={{ transform: [{ rotate: '135deg' }] }}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#0A0A0F', justifyContent: 'space-between' },
  callerSection:    { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 16 },
  avatar:           { width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: '#6C63FF' },
  avatarFallback:   { backgroundColor: '#2A2A3A', justifyContent: 'center', alignItems: 'center' },
  avatarLetter:     { fontSize: 48, fontWeight: '700', color: '#6C63FF' },
  callerName:       { fontSize: 28, fontWeight: '800', color: '#FFF' },
  callStatus:       { fontSize: 16, color: '#888' },
  callTypeBadge:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16161E', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
  callTypeText:     { color: '#FFF', fontSize: 13 },
  controls:         { paddingHorizontal: 24, gap: 32 },
  controlRow:       { flexDirection: 'row', justifyContent: 'space-evenly' },
  controlBtn:       { alignItems: 'center', gap: 8 },
  controlIcon:      { width: 56, height: 56, borderRadius: 28, backgroundColor: '#16161E', justifyContent: 'center', alignItems: 'center' },
  controlIconActive:{ backgroundColor: '#2A2A3A' },
  controlLabel:     { color: '#888', fontSize: 12 },
  hangupBtn:        { width: 70, height: 70, borderRadius: 35, backgroundColor: '#FF4444', justifyContent: 'center', alignItems: 'center', alignSelf: 'center', shadowColor: '#FF4444', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 8 },
});