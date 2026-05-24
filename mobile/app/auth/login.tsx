import { useThemeStore } from '../../store/themeStore';
import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useAuthStore } from '../../store/authStore';

export default function LoginScreen() {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const { login, isLoading, error, clearError, isAuthenticated } = useAuthStore();
  const router = useRouter();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: colors.background },
  content:        { flex: 1, justifyContent: 'center', paddingHorizontal: 32 },
  logo:           { fontSize: 52, fontWeight: '900', color: colors.primary, textAlign: 'center', marginBottom: 8 },
  subtitle:       { fontSize: 16, color: colors.textMuted, textAlign: 'center', marginBottom: 40 },
  errorBox:       { backgroundColor: '#2D1B1B', borderRadius: 8, padding: 12, marginBottom: 16 },
  errorText:      { color: '#FF6B6B', textAlign: 'center', fontSize: 14 },
  input:          { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 16, fontSize: 16, color: colors.text, marginBottom: 16 },
  button:         { backgroundColor: colors.primary, borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.6 },
  buttonText:     { color: '#FFF', fontSize: 16, fontWeight: '700' },
  footer:         { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
  footerText:     { color: colors.textMuted, fontSize: 14 },
  linkText:       { color: colors.primary, fontSize: 14, fontWeight: '600' },
});
  // Quand isAuthenticated devient true → rediriger
  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/tabs/feed');
    }
  }, [isAuthenticated]);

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
        <Text style={styles.logo}>LinkAI</Text>
        <Text style={styles.subtitle}>Connecte-toi à ton réseau</Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.textMuted}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <TextInput
          style={styles.input}
          placeholder="Mot de passe"
          placeholderTextColor={colors.textMuted}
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

