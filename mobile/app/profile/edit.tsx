import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, Switch, Alert, ActivityIndicator,
  ScrollView, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/authStore';
import { useThemeStore } from '../../store/themeStore';
import api from '../../services/api';

export default function EditProfileScreen() {
  const { user, updateUser } = useAuthStore();
  const { colors } = useThemeStore();
  const router  = useRouter();
  const insets  = useSafeAreaInsets();

  const [displayName, setDisplayName] = useState(user?.display_name ?? '');
  const [bio,         setBio]         = useState(user?.bio ?? '');
  const [isPrivate,   setIsPrivate]   = useState(user?.is_private ?? false);
  const [isSaving,    setIsSaving]    = useState(false);

  const styles = StyleSheet.create({
    container:      { flex: 1, backgroundColor: colors.background },
    header:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
    title:          { fontSize: 17, fontWeight: '700', color: colors.text },
    saveText:       { color: colors.primary, fontSize: 15, fontWeight: '700' },
    form:           { padding: 16, gap: 8 },
    label:          { fontSize: 13, color: colors.textSecondary, fontWeight: '600', marginTop: 12, marginBottom: 6 },
    input:          { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, fontSize: 15, color: colors.text },
    bioInput:       { minHeight: 90, textAlignVertical: 'top' },
    charCount:      { color: colors.textMuted, fontSize: 12, textAlign: 'right', marginTop: 4 },
    switchRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.surface, borderRadius: 12, padding: 14, marginTop: 12, borderWidth: 1, borderColor: colors.border },
    switchLabel:    { fontSize: 15, fontWeight: '600', color: colors.text },
    switchDesc:     { fontSize: 12, color: colors.textMuted, marginTop: 2 },
    readOnly:       { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
    readOnlyLabel:  { fontSize: 12, color: colors.textMuted, marginBottom: 4 },
    readOnlyValue:  { fontSize: 15, color: colors.textSecondary },
  });

  const handleSave = async () => {
    if (!displayName.trim()) {
      Alert.alert('Erreur', 'Le nom affiché est requis.');
      return;
    }
    setIsSaving(true);
    try {
      const { data } = await api.put('/users/me', {
        display_name: displayName.trim(),
        bio:          bio.trim(),
        is_private:   isPrivate,
      });
      updateUser({ display_name: data.display_name, bio: data.bio, is_private: data.is_private });
      Alert.alert('Succès', 'Profil mis à jour !', [{ text: 'OK', onPress: () => router.back() }]);
    } catch {
      Alert.alert('Erreur', 'Impossible de mettre à jour le profil.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title}>Modifier le profil</Text>
        <TouchableOpacity onPress={handleSave} disabled={isSaving}>
          {isSaving
            ? <ActivityIndicator size="small" color={colors.primary} />
            : <Text style={styles.saveText}>Enregistrer</Text>
          }
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.form}>
        <Text style={styles.label}>Nom affiché</Text>
        <TextInput
          style={styles.input}
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={50}
          placeholder="Ton nom"
          placeholderTextColor={colors.textMuted}
        />

        <Text style={styles.label}>Biographie</Text>
        <TextInput
          style={[styles.input, styles.bioInput]}
          value={bio}
          onChangeText={setBio}
          maxLength={150}
          placeholder="Parle de toi..."
          placeholderTextColor={colors.textMuted}
          multiline
        />
        <Text style={styles.charCount}>{bio.length}/150</Text>

        <View style={styles.switchRow}>
          <View>
            <Text style={styles.switchLabel}>Compte privé</Text>
            <Text style={styles.switchDesc}>Seuls tes abonnés voient tes posts</Text>
          </View>
          <Switch
            value={isPrivate}
            onValueChange={setIsPrivate}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#FFF"
          />
        </View>

        <View style={styles.readOnly}>
          <Text style={styles.readOnlyLabel}>Pseudonyme</Text>
          <Text style={styles.readOnlyValue}>@{user?.username}</Text>
        </View>
        <View style={styles.readOnly}>
          <Text style={styles.readOnlyLabel}>Email</Text>
          <Text style={styles.readOnlyValue}>{user?.email}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}