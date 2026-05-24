import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, ScrollView, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function RegisterScreen() {
  const [form, setForm] = useState({
    username: '', display_name: '', email: '', password: '', confirm: '',
  });
  const { register, isLoading, error, clearError, isAuthenticated } = useAuthStore();
  
  const router = useRouter();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: colors.background },
  scroll:         { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 60 },
  logo:           { fontSize: 52, fontWeight: '900', color: colors.primary, textAlign: 'center', marginBottom: 8 },
  subtitle:       { fontSize: 16, color: colors.textMuted, textAlign: 'center', marginBottom: 40 },
  errorBox:       { backgroundColor: '#2D1B1B', borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText:      { color: '#FF6B6B', textAlign: 'center', fontSize: 14 },
  input:          { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, fontSize: 16, color: colors.text, marginBottom: 14 },
  button:         { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText:     { color: '#FFF', fontSize: 16, fontWeight: '700' },
  footer:         { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
  footerText:     { color: colors.textMuted, fontSize: 14 },
  linkText:       { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
  useEffect(() => {
  if (isAuthenticated) {
    router.replace('/tabs/feed');
  }
  }, [isAuthenticated]);

  const update = (key: keyof typeof form, value: string) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleRegister = async () => {
    if (!form.username || !form.display_name || !form.email || !form.password) {
      Alert.alert('Erreur', 'Remplis tous les champs.');
      return;
    }
    if (form.password !== form.confirm) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }
    clearError();
    await register({
      username:     form.username.toLowerCase(),
      display_name: form.display_name,
      email:        form.email,
      password:     form.password,
    });
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>LinkAI</Text>
        <Text style={styles.subtitle}>Crée ton compte</Text>

        {error && <View style={styles.errorBox}><Text style={styles.errorText}>{error}</Text></View>}

        {[
          { key: 'username',     placeholder: 'Pseudonyme',      capitalize: 'none' as const },
          { key: 'display_name', placeholder: 'Nom affiché',     capitalize: 'words' as const },
          { key: 'email',        placeholder: 'Email',           capitalize: 'none' as const },
        ].map(({ key, placeholder, capitalize }) => (
          <TextInput
            key={key}
            style={styles.input}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            value={form[key as keyof typeof form]}
            onChangeText={v => update(key as keyof typeof form, v)}
            autoCapitalize={capitalize}
            autoCorrect={false}
          />
        ))}

        <TextInput
          style={styles.input}
          placeholder="Mot de passe (8 min)"
          placeholderTextColor={colors.textMuted}
          value={form.password}
          onChangeText={v => update('password', v)}
          secureTextEntry
        />
        <TextInput
          style={styles.input}
          placeholder="Confirmer le mot de passe"
          placeholderTextColor={colors.textMuted}
          value={form.confirm}
          onChangeText={v => update('confirm', v)}
          secureTextEntry
        />

        <TouchableOpacity
          style={[styles.button, isLoading && styles.buttonDisabled]}
          onPress={handleRegister}
          disabled={isLoading}
        >
          {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Créer mon compte</Text>}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Déjà un compte ? </Text>
          <Link href="/auth/login" asChild>
            <TouchableOpacity><Text style={styles.linkText}>Se connecter</Text></TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// const styles = StyleSheet.create({
//   container:      { flex: 1, backgroundColor: '#0A0A0F' },
//   scroll:         { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 60 },
//   logo:           { fontSize: 52, fontWeight: '900', color: '#6C63FF', textAlign: 'center', marginBottom: 8 },
//   subtitle:       { fontSize: 16, color: '#555', textAlign: 'center', marginBottom: 40 },
//   errorBox:       { backgroundColor: '#2D1B1B', borderRadius: 8, padding: 12, marginBottom: 16 },
//   errorText:      { color: '#FF6B6B', textAlign: 'center', fontSize: 14 },
//   input:          { backgroundColor: '#16161E', borderWidth: 1, borderColor: '#2A2A3A', borderRadius: 12, padding: 16, fontSize: 16, color: '#FFF', marginBottom: 14 },
//   button:         { backgroundColor: '#6C63FF', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
//   buttonDisabled: { opacity: 0.6 },
//   buttonText:     { color: '#FFF', fontSize: 16, fontWeight: '700' },
//   footer:         { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
//   footerText:     { color: '#555', fontSize: 14 },
//   linkText:       { color: '#6C63FF', fontSize: 14, fontWeight: '600' },
// });