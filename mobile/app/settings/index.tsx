/**
 * app/settings/index.tsx
 * Page Settings style Instagram
 */
import { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Switch, Image, Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import api from '../../services/api';

interface SettingItem {
  icon:    keyof typeof Ionicons.glyphMap;
  label:   string;
  onPress: () => void;
  value?:  string;
  toggle?: boolean;
  toggled?: boolean;
  danger?: boolean;
  badge?:  string;
}

export default function SettingsScreen() {
  const { user, logout }           = useAuthStore();
  const { isDark, colors, setTheme, theme } = useThemeStore();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  const handleDeleteAccount = () => {
    Alert.alert(
      '⚠️ Supprimer le compte',
      'Cette action est IRRÉVERSIBLE. Toutes vos données seront supprimées.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text:    'Supprimer définitivement',
          style:   'destructive',
          onPress: async () => {
            try {
              await api.delete('/users/me');
              await logout();
            } catch {
              Alert.alert('Erreur', 'Impossible de supprimer le compte.');
            }
          },
        },
      ]
    );
  };

  const sections: { title: string; items: SettingItem[] }[] = [
    {
      title: 'Compte',
      items: [
        {
          icon:    'person-outline',
          label:   'Modifier le profil',
          onPress: () => router.push('/profile/edit' as any),
        },
        {
          icon:    'lock-closed-outline',
          label:   'Confidentialité',
          onPress: () => router.push('/settings/privacy' as any),
          value:   user?.is_private ? 'Privé' : 'Public',
        },
        {
          icon:    'notifications-outline',
          label:   'Notifications',
          onPress: () => router.push('/settings/notifications' as any),
        },
      ],
    },
    {
      title: 'Apparence',
      items: [
        {
          icon:    isDark ? 'moon' : 'sunny',
          label:   isDark ? 'Mode clair' : 'Mode sombre',  
          onPress: () => setTheme(isDark ? 'light' : 'dark'),
          toggle:  true,
          toggled: isDark,
        },
      ],
    },
    {
      title: 'Partage',
      items: [
        {
          icon:    'qr-code-outline',
          label:   'Mon QR Code',
          onPress: () => router.push('/settings/qrcode' as any),
        },
        {
          icon:    'share-social-outline',
          label:   'Partager le profil',
          onPress: async () => {
            const { Share } = require('react-native');
            await Share.share({
              message: `Rejoins-moi sur LinkAI ! @${user?.username}`,
            });
          },
        },
      ],
    },
    {
      title: 'Support',
      items: [
        {
          icon:    'information-circle-outline',
          label:   'À propos',
          onPress: () => router.push('/settings/about' as any),
          value:   'v1.0.0',
        },
        {
          icon:    'help-circle-outline',
          label:   'Aide',
          onPress: () => {},
        },
      ],
    },
    {
      title: 'Compte',
      items: [
        {
          icon:    'log-out-outline',
          label:   'Se déconnecter',
          onPress: () => {
            Alert.alert('Déconnexion', 'Voulez-vous vous déconnecter ?', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Déconnecter', style: 'destructive', onPress: logout },
            ]);
          },
          danger: true,
        },
        {
          icon:    'trash-outline',
          label:   'Supprimer le compte',
          onPress: handleDeleteAccount,
          danger:  true,
        },
      ],
    },
  ];

  const bg      = colors.background;
  const surface = colors.surface;
  const border  = colors.border;
  const text    = colors.text;
  const textSec = colors.textSecondary;

  return (
    <View style={[styles.container, { backgroundColor: bg, paddingTop: insets.top }]}>

      {/* Header */}
      <View style={[styles.header, { borderBottomColor: border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={text} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: text }]}>Paramètres</Text>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Profil card */}
        <TouchableOpacity
          style={[styles.profileCard, { backgroundColor: surface, borderColor: border }]}
          onPress={() => router.back()}
        >
          {user?.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.profileAvatar} />
          ) : (
            <View style={[styles.profileAvatar, styles.avatarFallback, { backgroundColor: colors.surface2 }]}>
              <Text style={[styles.avatarLetter, { color: colors.primary }]}>
                {user?.display_name?.[0]?.toUpperCase() ?? '?'}
              </Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={[styles.profileName, { color: text }]}>
              {user?.display_name}
            </Text>
            <Text style={[styles.profileUsername, { color: textSec }]}>
              @{user?.username}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={textSec} />
        </TouchableOpacity>

        {/* Sections */}
        {sections.map((section, si) => (
          <View key={si} style={styles.section}>
            <Text style={[styles.sectionTitle, { color: textSec }]}>
              {section.title}
            </Text>

            <View style={[styles.sectionCard, { backgroundColor: surface, borderColor: border }]}>
              {section.items.map((item, ii) => (
                <View key={ii}>
                  <TouchableOpacity
                    style={styles.settingItem}
                    onPress={item.onPress}
                    activeOpacity={0.7}
                  >
                    <View style={[
                      styles.settingIcon,
                      { backgroundColor: item.danger ? '#1A0808' : colors.surface2 }
                    ]}>
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={item.danger ? colors.danger : colors.primary}
                      />
                    </View>

                    <Text style={[
                      styles.settingLabel,
                      { color: item.danger ? colors.danger : text }
                    ]}>
                      {item.label}
                    </Text>

                    <View style={styles.settingRight}>
                      {item.value && (
                        <Text style={[styles.settingValue, { color: textSec }]}>
                          {item.value}
                        </Text>
                      )}
                      {item.toggle ? (
                        <Switch
                          value={item.toggled}
                          onValueChange={item.onPress}
                          trackColor={{ false: border, true: colors.primary }}
                          thumbColor="#FFF"
                        />
                      ) : (
                        <Ionicons
                          name="chevron-forward"
                          size={18}
                          color={colors.textMuted}
                        />
                      )}
                    </View>
                  </TouchableOpacity>

                  {ii < section.items.length - 1 && (
                    <View style={[styles.itemDivider, { backgroundColor: border }]} />
                  )}
                </View>
              ))}
            </View>
          </View>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:       { flex: 1 },
  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn:         { padding: 8 },
  title:           { fontSize: 18, fontWeight: '800' },
  profileCard:     { flexDirection: 'row', alignItems: 'center', margin: 16, borderRadius: 16, padding: 16, gap: 12, borderWidth: 1 },
  profileAvatar:   { width: 56, height: 56, borderRadius: 28 },
  avatarFallback:  { justifyContent: 'center', alignItems: 'center' },
  avatarLetter:    { fontSize: 22, fontWeight: '700' },
  profileInfo:     { flex: 1 },
  profileName:     { fontSize: 16, fontWeight: '700' },
  profileUsername: { fontSize: 13, marginTop: 2 },
  section:         { marginBottom: 8 },
  sectionTitle:    { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1, paddingHorizontal: 16, paddingVertical: 8 },
  sectionCard:     { marginHorizontal: 16, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  settingItem:     { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  settingIcon:     { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  settingLabel:    { flex: 1, fontSize: 15 },
  settingRight:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
  settingValue:    { fontSize: 13 },
  itemDivider:     { height: 1, marginLeft: 64 },
});