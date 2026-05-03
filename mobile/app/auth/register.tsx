/**
 * app/auth/register.tsx
 * Écran d'inscription
 */
import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, ScrollView, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Link } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function RegisterScreen() {
  const [form, setForm] = useState({
    username:     '',
    display_name: '',
    email:        '',
    password:     '',
    confirm:      '',
  });

  const { register, isLoading, error, clearError } = useAuthStore();

  const update = (key: keyof typeof form, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const handleRegister = async () => {
    const { username, display_name, email, password, confirm } = form;

    if (!username || !display_name || !email || !password) {
      Alert.alert('Erreur', 'Remplis tous les champs.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Erreur', 'Mot de passe : 8 caractères minimum.');
      return;
    }

    clearError();
    await register({
      username:     username.toLowerCase(),
      display_name,
      email,
      password,
    });
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.logo}>LinkAI</Text>
        <Text style={styles.subtitle}>Crée ton compte</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Pseudonyme (3-30 caractères)"
            placeholderTextColor="#555"
            value={form.username}
            onChangeText={v => update('username', v)}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="Nom affiché"
            placeholderTextColor="#555"
            value={form.display_name}
            onChangeText={v => update('display_name', v)}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#555"
            value={form.email}
            onChangeText={v => update('email', v)}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Mot de passe (8 min)"
            placeholderTextColor="#555"
            value={form.password}
            onChangeText={v => update('password', v)}
            secureTextEntry
          />
          <TextInput
            style={styles.input}
            placeholder="Confirmer le mot de passe"
            placeholderTextColor="#555"
            value={form.confirm}
            onChangeText={v => update('confirm', v)}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleRegister}
          />

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={isLoading}
          >
            {isLoading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.buttonText}>Créer mon compte</Text>
            }
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>Déjà un compte ? </Text>
          <Link href="/auth/login" asChild>
            <TouchableOpacity>
              <Text style={styles.linkText}>Se connecter</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#0A0A0F' },
  scroll:         { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 60 },
  logo:           { fontSize: 52, fontWeight: '900', color: '#6C63FF', textAlign: 'center', marginBottom: 8 },
  subtitle:       { fontSize: 16, color: '#555', textAlign: 'center', marginBottom: 40 },
  errorBox:       { backgroundColor: '#2D1B1B', borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText:      { color: '#FF6B6B', textAlign: 'center', fontSize: 14 },
  form:           { gap: 14 },
  input: {
    backgroundColor: '#16161E',
    borderWidth:     1,
    borderColor:     '#2A2A3A',
    borderRadius:    12,
    padding:         16,
    fontSize:        16,
    color:           '#FFF',
  },
  button:         { backgroundColor: '#6C63FF', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText:     { color: '#FFF', fontSize: 16, fontWeight: '700' },
  footer:         { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
  footerText:     { color: '#555', fontSize: 14 },
  linkText:       { color: '#6C63FF', fontSize: 14, fontWeight: '600' },
});