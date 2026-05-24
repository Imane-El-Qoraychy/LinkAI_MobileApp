/**
 * app/settings/qrcode.tsx
 * QR Code du profil utilisateur
 */
import { useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Share, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

export default function QRCodeScreen() {
  const { user }      = useAuthStore();
  const { colors }    = useThemeStore();
  const router        = useRouter();
  const insets        = useSafeAreaInsets();
  const qrRef         = useRef<any>(null);

  // Données encodées dans le QR
  const qrData = JSON.stringify({
    type:     'linkai_profile',
    username: user?.username,
    id:       user?.id,
  });

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Scanne mon QR Code LinkAI pour me trouver ! @${user?.username}`,
        title:   'Mon profil LinkAI',
      });
    } catch {}
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Mon QR Code</Text>
        <TouchableOpacity onPress={handleShare} style={styles.backBtn}>
          <Ionicons name="share-outline" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>

        {/* Card QR */}
        <View style={[styles.qrCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>

          {/* Logo + username */}
          <Text style={[styles.appName, { color: colors.primary }]}>LinkAI</Text>
          <Text style={[styles.username, { color: colors.text }]}>@{user?.username}</Text>
          <Text style={[styles.displayName, { color: colors.textSecondary }]}>
            {user?.display_name}
          </Text>

          {/* QR Code */}
          <View style={[styles.qrWrapper, { backgroundColor: '#FFF' }]}>
            <QRCode
              value={qrData}
              size={220}
              color="#0A0A0F"
              backgroundColor="#FFFFFF"
              logo={{ uri: 'https://via.placeholder.com/50x50/6C63FF/FFFFFF?text=L' }}
              logoSize={40}
              logoMargin={4}
              logoBorderRadius={10}
              getRef={(ref) => (qrRef.current = ref)}
            />
          </View>

          <Text style={[styles.scanText, { color: colors.textMuted }]}>
            Scanne pour me trouver sur LinkAI
          </Text>
        </View>

        {/* Boutons */}
        <TouchableOpacity
          style={[styles.shareBtn, { backgroundColor: colors.primary }]}
          onPress={handleShare}
        >
          <Ionicons name="share-outline" size={20} color="#FFF" />
          <Text style={styles.shareBtnText}>Partager mon QR Code</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.scanBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => Alert.alert('Scanner', 'Fonctionnalité à venir — caméra QR scanner')}
        >
          <Ionicons name="scan-outline" size={20} color={colors.primary} />
          <Text style={[styles.scanBtnText, { color: colors.primary }]}>
            Scanner un QR Code
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1 },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn:      { padding: 8 },
  title:        { fontSize: 18, fontWeight: '800' },
  content:      { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 32, gap: 16 },
  qrCard:       { width: '100%', alignItems: 'center', borderRadius: 24, padding: 28, gap: 12, borderWidth: 1 },
  appName:      { fontSize: 28, fontWeight: '900' },
  username:     { fontSize: 20, fontWeight: '700' },
  displayName:  { fontSize: 14 },
  qrWrapper:    { padding: 16, borderRadius: 16, marginVertical: 8 },
  scanText:     { fontSize: 13, textAlign: 'center' },
  shareBtn:     { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 14 },
  shareBtnText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  scanBtn:      { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 14, borderWidth: 1 },
  scanBtnText:  { fontWeight: '700', fontSize: 16 },
});