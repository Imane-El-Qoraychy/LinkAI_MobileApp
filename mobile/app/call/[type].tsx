/**
 * app/call/[type].tsx
 * Écran d'appel audio/vidéo avec Agora RTC
 */
import { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Alert, Image, Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import api from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { wsService } from '../../services/websocket';
import { RtcSurfaceView, VideoSourceType } from 'react-native-agora';

// Import conditionnel Agora
let AgoraEngine: any = null;
let AgoraRTC: any    = null;

try {
  const Agora = require('react-native-agora');
  AgoraRTC   = Agora;
  console.log('✅ Agora SDK chargé');
} catch (e) {
  console.log('⚠️  Agora SDK non disponible — mode simulation');
}

export default function CallScreen() {
 const params = useLocalSearchParams<{
  type?:     string;
  userId?:   string;
  callType?: string;
  callId?:   string;
  channel?:  string;
  token?:    string;
  uid?:      string;    // ← AJOUTER
}>();

  const { user } = useAuthStore();
  const router   = useRouter();
  const insets   = useSafeAreaInsets();

  const [callStatus,  setCallStatus]  = useState<'calling' | 'connected' | 'ended'>('calling');
  const [isMuted,     setIsMuted]     = useState(false);
  const [isCamOff,    setIsCamOff]    = useState(false);
  const [isSpeaker,   setIsSpeaker]   = useState(true);
  const [duration,    setDuration]    = useState(0);
  const [otherUser,   setOtherUser]   = useState<any>(null);
  const [callId,      setCallId]      = useState<string>('');
  const [agoraToken,  setAgoraToken]  = useState<string>('');
  const [channel,     setChannel]     = useState<string>('');
  const [agoraUid, setAgoraUid] = useState<number>(0);
  const [remoteUid, setRemoteUid] = useState<number>(0);
  
  const engineRef    = useRef<any>(null);
  const callIdRef = useRef<string>('');

  // const timerRef     = useRef<ReturnType<typeof setInterval>>();
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const isVideo    = params.callType === 'video' || params.type === 'video';
  const isIncoming = !!params.callId;
  useEffect(() => {
    callIdRef.current = callId;
  }, [callId]);
  useEffect(() => {
    if (params.userId) loadUser(params.userId);

    if (isIncoming) {
      setCallId(params.callId!);
      setChannel(params.channel!);
      setAgoraToken(params.token ?? '');
      const uid = parseInt(params.uid ?? '0');
      setAgoraUid(uid);
      joinAgoraChannel(params.channel!, params.token ?? '', uid);
    } else {
      // Appel sortant
      initiateCall();
    }

    // Écouter la fin d'appel
   const unsub = wsService.on('call_ended', (data: any) => {
    console.log('[WS] call_ended reçu :', data.call_id, 'mon callId:', callIdRef.current);
    if (data.call_id === callIdRef.current || !callIdRef.current) {
      endCall(false);
    }
  });

    return () => {
      unsub();
      cleanupAgora();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Timer durée
  // useEffect(() => {
  //   if (callStatus === 'connected') {
  //     startTimeRef.current = Date.now();
  //     timerRef.current = setInterval(() => {
  //       setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
  //     }, 1000);
  //   }
  //   return () => {
  //     if (timerRef.current) clearInterval(timerRef.current);
  //   };
  // }, [callStatus]);

  // useEffect(() => {
  //   if (callStatus !== 'connected') return;

  //   // Démarrer le timer SEULEMENT quand connecté
  //   startTimeRef.current = Date.now();
  //   timerRef.current = setInterval(() => {
  //     setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
  //   }, 1000);

  //   return () => {
  //     if (timerRef.current) {
  //       clearInterval(timerRef.current);
  //       timerRef.current = null;
  //     }
  //   };
  // }, [callStatus]); // ← dépend de callStatus
  useEffect(() => {
  if (callStatus !== 'connected') return;
  if (remoteUid === 0) return; // 👈 AJOUT MINIMAL

  startTimeRef.current = Date.now();

  timerRef.current = setInterval(() => {
    setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
  }, 1000);

  return () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };
}, [callStatus, remoteUid]);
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
      setChannel(data.agora_channel);
      setAgoraToken(data.agora_token);
      setAgoraUid(data.agora_uid ?? 0); 

      // await loadUser(params.userId);
      await joinAgoraChannel(
  data.agora_channel,
  data.agora_token,
  data.agora_uid ?? 0
);

    } catch (err: any) {
      Alert.alert('Erreur', 'Impossible d\'initier l\'appel.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    }
  };
    
  const joinAgoraChannel = async (channelName: string,token: string,uid: number) => {
       const appId = process.env.EXPO_PUBLIC_AGORA_APP_ID ?? '';

       console.log('TOKEN RECU =', token);
       console.log('UID RECU =', uid);

  if (!appId) {
    Alert.alert('Erreur', 'App ID Agora manquant');
    return;
  }

  if (token.startsWith('DEV_TOKEN')) {
    setTimeout(() => setCallStatus('connected'), 2000);
    return;
  }

  try {
    const {
      createAgoraRtcEngine,
      ChannelProfileType,
      ClientRoleType,
    } = require('react-native-agora');

    const engine = createAgoraRtcEngine();
    engineRef.current = engine;

    engine.initialize({
      appId,
      channelProfile:
        ChannelProfileType.ChannelProfileCommunication,
    });

    if (Platform.OS === 'android') {
      const { PermissionsAndroid } = require('react-native');
      await PermissionsAndroid.requestMultiple([
        'android.permission.RECORD_AUDIO',
        'android.permission.CAMERA',
      ]);
    }

    engine.enableAudio();
    engine.setEnableSpeakerphone(true);
    engine.adjustRecordingSignalVolume(100);
    engine.adjustPlaybackSignalVolume(100);

    if (isVideo) {
      engine.enableVideo();
    }

    engine.registerEventHandler({
      onJoinChannelSuccess: (connection: any, elapsed: number) => {
        console.log('[Agora] ✅ Canal rejoint');
        setCallStatus('connected');
      },

      onUserJoined: (connection: any, remoteUid: number) => {
          console.log('[Agora] ✅ Remote user joined:', remoteUid);
          setRemoteUid(remoteUid);
          setCallStatus('connected');
     },

      onUserOffline: (connection: any, remoteUid: number) => {
        console.log('[Agora] User offline');
        endCall(false);
      },

      onError: (err: number, msg: string) => {
        console.log('[Agora] ❌ Error:', err, msg);

        if (err === 110) {
          Alert.alert(
            'Token invalide',
            `UID utilisé: ${uid}\nVérifiez que App ID et Certificate correspondent.`,
            [{ text: 'OK', onPress: () => router.back() }]
          );
        }
      },
    });
     // ← Utiliser l'UID du backend (pas aléatoire)
    console.log('[Agora] Join channel:',channelName,'UID:',uid);

    engine.joinChannel(token, channelName, uid, {
      clientRoleType:ClientRoleType.ClientRoleBroadcaster,

      publishMicrophoneTrack: true,
      publishCameraTrack: isVideo,

      autoSubscribeAudio: true,
      autoSubscribeVideo: isVideo,
    });

  } catch (e: any) {
    console.log('[Agora] ❌ Exception:', e.message);

  
  }
};
//     // UID numérique unique
//     const numericUid = Math.floor(Math.random() * 100000) + 1;

//     // Rejoindre le channel
//     engine.joinChannel(token, channelName, numericUid, {
//       clientRoleType:         ClientRoleType.ClientRoleBroadcaster,
//       publishMicrophoneTrack: true,
//       publishCameraTrack:     isVideo,
//       autoSubscribeAudio:     true,
//       autoSubscribeVideo:     isVideo,
//     });

//   } catch (e: any) {
//     console.log('[Agora] ❌ Exception :', e.message);
//     Alert.alert('Erreur Agora', e.message);
//   }
// };

  const cleanupAgora = async () => {
    try {
      if (engineRef.current) {
        await engineRef.current.leaveChannel();
        engineRef.current.release();
        engineRef.current = null;
      }
    } catch {}
  };

  const endCall = async (isInitiator = true) => {
    if (timerRef.current) clearInterval(timerRef.current);

    if (isInitiator && callId) {
      await api.post(`/calls/${callId}/end`, {
        call_id:          callId,
        duration_seconds: duration,
      }).catch(() => {});
    }

    await cleanupAgora();
    setCallStatus('ended');
    // setTimeout(() => router.back(), 800);
    setTimeout(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/'); // ou ton home/chat
      }
    }, 800);
  };

  // ── Contrôles ─────────────────────────────────────────────
  // const toggleMute = () => {
  //   const newMuted = !isMuted;
  //   setIsMuted(newMuted);
  //   engineRef.current?.muteLocalAudioStream(newMuted).catch(() => {});
  // };

  // const toggleCamera = () => {
  //   const newCamOff = !isCamOff;
  //   setIsCamOff(newCamOff);
  //   engineRef.current?.muteLocalVideoStream(newCamOff).catch(() => {});
  // };

  // const toggleSpeaker = () => {
  //   const newSpeaker = !isSpeaker;
  //   setIsSpeaker(newSpeaker);
  //   engineRef.current?.setEnableSpeakerphone(newSpeaker).catch(() => {});
  // };

  // const switchCamera = () => {
  //   engineRef.current?.switchCamera().catch(() => {});
  // };



  
//   const toggleMute = () => {
//   const newMuted = !isMuted;
//   setIsMuted(newMuted);
//   try {
//     engineRef.current?.muteLocalAudioStream(newMuted);
//   } catch {}
// };

const toggleMute = async () => {
  const newMuted = !isMuted;
  setIsMuted(newMuted);
  try {
    if (engineRef.current) {
      // Utilise muteLocalAudioStream (pas adjustRecordingSignalVolume)
      await engineRef.current.muteLocalAudioStream(newMuted);
      console.log('[Agora] Micro', newMuted ? 'coupé' : 'activé');
    }
  } catch (e) {
    console.log('[Agora] Erreur micro:', e);
  }
};

const toggleCamera = () => {
  const newCamOff = !isCamOff;
  setIsCamOff(newCamOff);
  try {
    engineRef.current?.muteLocalVideoStream(newCamOff);
  } catch {}
};

const toggleSpeaker = () => {
  const newSpeaker = !isSpeaker;
  setIsSpeaker(newSpeaker);
  try {
    engineRef.current?.setEnableSpeakerphone(newSpeaker);
  } catch {}
};

const switchCamera = () => {
  try {
    engineRef.current?.switchCamera();
  } catch {}
};



///////////////////////////////

  const formatDuration = (s: number) => {
    const m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* Info appelant */}
      {/* <View style={styles.callerSection}>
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

        <Text style={styles.callStatusText}>
          {callStatus === 'calling'
            ? (isIncoming ? '📞 Appel entrant...' : '📞 Appel en cours...')
            : callStatus === 'connected'
            ? formatDuration(duration)
            : '✅ Appel terminé'}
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
      </View> */}


      {/* Zone vidéo */}
      {isVideo && callStatus === 'connected' ? (
        <View style={styles.videoContainer}>
          {/* Vidéo distante (grande) */}
          {remoteUid !== 0 && (
            <RtcSurfaceView
              style={styles.remoteVideo}
              canvas={{ uid: remoteUid, sourceType: VideoSourceType.VideoSourceRemote }}
            />
          )}
          {/* Ma vidéo (petite, en haut à droite) */}
          <RtcSurfaceView
            style={styles.localVideo}
            canvas={{ uid: 0, sourceType: VideoSourceType.VideoSourceCamera }}
          />
        </View>
      ) : (
          /* Vue audio normale */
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
            <Text style={styles.callerName}>{otherUser?.display_name ?? '...'}</Text>
              <Text style={styles.callStatusText}>
                {callStatus === 'calling'
                  ? (isIncoming ? '📞 Appel entrant...' : '⏳ Connexion...')
                  : callStatus === 'connected' ? formatDuration(duration)
                  : '✅ Appel terminé'}
              </Text>
            <View style={styles.callTypeBadge}>
                <Ionicons name={isVideo ? 'videocam' : 'call'} size={14} color="#FFF" />
                <Text style={styles.callTypeText}>
                  {isVideo ? 'Appel vidéo' : 'Appel audio'}
                </Text>
            </View>
          </View>
        )}

      {/* ////////////////////////////////////////////////////// */}

      {/* Contrôles */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + 24 }]}>
        <View style={styles.controlRow}>

          {/* Micro */}
          <TouchableOpacity style={styles.controlBtn} onPress={toggleMute}>
            <View style={[styles.controlIcon, isMuted && styles.controlIconRed]}>
              <Ionicons
                name={isMuted ? 'mic-off' : 'mic'}
                size={24}
                color="#FFF"
              />
            </View>
            <Text style={styles.controlLabel}>
              {isMuted ? 'Micro off' : 'Micro'}
            </Text>
          </TouchableOpacity>

          {/* Haut-parleur */}
          <TouchableOpacity style={styles.controlBtn} onPress={toggleSpeaker}>
            <View style={styles.controlIcon}>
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

          {/* Caméra (vidéo seulement) */}
          {isVideo && (
            <TouchableOpacity style={styles.controlBtn} onPress={toggleCamera}>
              <View style={[styles.controlIcon, isCamOff && styles.controlIconRed]}>
                <Ionicons
                  name={isCamOff ? 'videocam-off' : 'videocam'}
                  size={24}
                  color="#FFF"
                />
              </View>
              <Text style={styles.controlLabel}>
                {isCamOff ? 'Cam off' : 'Caméra'}
              </Text>
            </TouchableOpacity>
          )}

          {/* Retourner caméra */}
          {isVideo && (
            <TouchableOpacity style={styles.controlBtn} onPress={switchCamera}>
              <View style={styles.controlIcon}>
                <Ionicons name="camera-reverse-outline" size={24} color="#FFF" />
              </View>
              <Text style={styles.controlLabel}>Retourner</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Raccrocher */}
        <TouchableOpacity
          style={styles.hangupBtn}
          onPress={() => endCall(true)}
        >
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
  callStatusText:   { fontSize: 16, color: '#888' },
  callTypeBadge:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16161E', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6, borderWidth: 1, borderColor: '#2A2A3A' },
  callTypeText:     { color: '#FFF', fontSize: 13 },
  controls:         { paddingHorizontal: 24, gap: 32 },
  controlRow:       { flexDirection: 'row', justifyContent: 'space-evenly' },
  controlBtn:       { alignItems: 'center', gap: 8 },
  controlIcon:      { width: 56, height: 56, borderRadius: 28, backgroundColor: '#16161E', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#2A2A3A' },
  controlIconRed:   { backgroundColor: '#3D1515', borderColor: '#FF4444' },
  controlLabel:     { color: '#888', fontSize: 12 },
  hangupBtn:        { width: 72, height: 72, borderRadius: 36, backgroundColor: '#FF4444', justifyContent: 'center', alignItems: 'center', alignSelf: 'center', shadowColor: '#FF4444', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 10 },
  videoContainer: { flex: 1, backgroundColor: '#000', position: 'relative' },
  remoteVideo:    { flex: 1, width: '100%' },
  localVideo:     { position: 'absolute', top: 20, right: 16, width: 100, height: 140, borderRadius: 12, borderWidth: 2, borderColor: '#6C63FF' },
});