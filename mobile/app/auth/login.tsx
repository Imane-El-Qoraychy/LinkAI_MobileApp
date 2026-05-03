/**
 * app/auth/login.tsx
 * Écran de connexion
 */
import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Link } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function LoginScreen() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');

  const { login, isLoading, error, clearError } = useAuthStore();

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Erreur', 'Remplis tous les champs.');
      return;
    }
    clearError();
    await login(email.trim().toLowerCase(), password);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>

        {/* Logo */}
        <Text style={styles.logo}>LinkAI</Text>
        <Text style={styles.subtitle}>Connecte-toi à ton réseau</Text>

        {/* Erreur */}
        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Formulaire */}
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor="#555"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            placeholder="Mot de passe"
            placeholderTextColor="#555"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.buttonText}>Se connecter</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Lien inscription */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>Pas de compte ? </Text>
          <Link href="/auth/register" asChild>
            <TouchableOpacity>
              <Text style={styles.linkText}>S'inscrire</Text>
            </TouchableOpacity>
          </Link>
        </View>

      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#0A0A0F' },
  content:        { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  logo:           { fontSize: 52, fontWeight: '900', color: '#6C63FF', textAlign: 'center', marginBottom: 8 },
  subtitle:       { fontSize: 16, color: '#555', textAlign: 'center', marginBottom: 40 },
  errorBox:       { backgroundColor: '#2D1B1B', borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText:      { color: '#FF6B6B', textAlign: 'center', fontSize: 14 },
  form:           { gap: 16 },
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