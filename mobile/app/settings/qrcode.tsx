/**
 * app/settings/qrcode.tsx
 * QR Code via API web — fonctionne sans rebuild
 */
import {
  View, Text, TouchableOpacity, StyleSheet,
  Share, Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';

export default function QRCodeScreen() {
  const { user }   = useAuthStore();
  const { colors } = useThemeStore();
  const router     = useRouter();
  const insets     = useSafeAreaInsets();

  // Données du QR Code
  const qrData  = `linkai://profile/${user?.username}`;

  // API gratuite pour générer un QR Code en image
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qrData)}&bgcolor=ffffff&color=0a0a0f&margin=10`;

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Retrouve-moi sur LinkAI !\n@${user?.username}`,
        title:   'Mon profil LinkAI',
      });
    } catch {}
  };

  return (
    <View style={[styles.container, {
      backgroundColor: colors.background,
      paddingTop:      insets.top,
    }]}>

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.btn}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Mon QR Code</Text>
        <TouchableOpacity onPress={handleShare} style={styles.btn}>
          <Ionicons name="share-outline" size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>

        {/* Card */}
        <View style={[styles.card, {
          backgroundColor: colors.surface,
          borderColor:     colors.border,
        }]}>
          <Text style={[styles.appName, { color: colors.primary }]}>
            LinkAI
          </Text>
          <Text style={[styles.username, { color: colors.text }]}>
            @{user?.username}
          </Text>
          <Text style={[styles.displayName, { color: colors.textSecondary }]}>
            {user?.display_name}
          </Text>

          {/* QR Code image depuis API */}
          <View style={styles.qrWrapper}>
            <Image
              source={{ uri: qrImageUrl }}
              style={styles.qrImage}
              resizeMode="contain"
            />
          </View>

          <Text style={[styles.scanHint, { color: colors.textMuted }]}>
            Scanne pour me trouver sur LinkAI
          </Text>
        </View>

        {/* Bouton partager */}
        <TouchableOpacity
          style={[styles.shareBtn, { backgroundColor: colors.primary }]}
          onPress={handleShare}
        >
          <Ionicons name="share-outline" size={20} color="#FFF" />
          <Text style={styles.shareBtnText}>Partager mon QR Code</Text>
        </TouchableOpacity>

        {/* Info */}
        <View style={[styles.infoBox, {
          backgroundColor: colors.surface,
          borderColor:     colors.border,
        }]}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={colors.primary}
          />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            Montre ce QR Code pour que quelqu'un trouve ton profil LinkAI.
          </Text>
        </View>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1 },
  header:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 12, borderBottomWidth: 1 },
  btn:          { padding: 8 },
  title:        { fontSize: 18, fontWeight: '800' },
  content:      { flex: 1, alignItems: 'center', paddingHorizontal: 24, paddingTop: 32, gap: 16 },
  card:         { width: '100%', alignItems: 'center', borderRadius: 24, padding: 28, gap: 12, borderWidth: 1 },
  appName:      { fontSize: 28, fontWeight: '900' },
  username:     { fontSize: 20, fontWeight: '700' },
  displayName:  { fontSize: 14 },
  qrWrapper:    { padding: 16, borderRadius: 16, backgroundColor: '#FFF', marginVertical: 8 },
  qrImage:      { width: 220, height: 220 },
  scanHint:     { fontSize: 13, textAlign: 'center' },
  shareBtn:     { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, paddingVertical: 14 },
  shareBtnText: { color: '#FFF', fontWeight: '700', fontSize: 16 },
  infoBox:      { width: '100%', flexDirection: 'row', gap: 10, borderRadius: 12, padding: 14, borderWidth: 1 },
  infoText:     { flex: 1, fontSize: 13, lineHeight: 18 },
});