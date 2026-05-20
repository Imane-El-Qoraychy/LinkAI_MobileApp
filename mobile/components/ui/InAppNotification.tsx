/**
 * components/ui/InAppNotification.tsx
 * Notification visuelle qui apparaît en haut de l'écran
 * comme sur Instagram/WhatsApp
 */
import { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  visible:   boolean;
  title:     string;
  body:      string;
  icon?:     keyof typeof Ionicons.glyphMap;
  onPress?:  () => void;
  onDismiss: () => void;
  duration?: number;    // ← AJOUTER
}

export default function InAppNotification({
  visible, title, body, icon = 'notifications',
  onPress, onDismiss,
  duration,
}: Props) {
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
//   const timer      = useRef<ReturnType<typeof setTimeout>>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;

      // Apparition
      Animated.parallel([
        Animated.spring(translateY, {
          toValue:         0,
          useNativeDriver: true,
          tension:         80,
          friction:        10,
        }),
        Animated.timing(opacity, {
          toValue:         1,
          duration:        200,
          useNativeDriver: true,
        }),
      ]).start();

      // Disparition automatique après 4 secondes
   // Remplace 4000 par 8000 pour les appels
    const isCall = icon === 'call';

    timer.current = setTimeout(() => {
      hide();
    }, isCall ? 30000 : 8000);
    
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [visible]);

  const hide = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue:         -120,
        duration:        300,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue:         0,
        duration:        300,
        useNativeDriver: true,
      }),
    ]).start(() => onDismiss());
  };

  if (!visible) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { transform: [{ translateY }], opacity },
      ]}
    >
      <TouchableOpacity
        style={styles.content}
        onPress={() => { hide(); onPress?.(); }}
        activeOpacity={0.9}
      >
        {/* Icône */}
        <View style={styles.iconBox}>
          <Ionicons name={icon} size={22} color="#6C63FF" />
        </View>

        {/* Texte */}
        <View style={styles.textBox}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          <Text style={styles.body}  numberOfLines={1}>{body}</Text>
        </View>

        {/* Fermer */}
        <TouchableOpacity onPress={hide} style={styles.closeBtn}>
          <Ionicons name="close" size={18} color="#555" />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    position:     'absolute',
    top:          50,
    left:         16,
    right:        16,
    zIndex:       9999,
    shadowColor:  '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius:  8,
    elevation:    10,
  },
  content: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: '#1A1A2E',
    borderRadius:    16,
    padding:         14,
    gap:             12,
    borderWidth:     1,
    borderColor:     '#2A2A3A',
  },
  iconBox: {
    width:           42,
    height:          42,
    borderRadius:    21,
    backgroundColor: '#0D0D1A',
    justifyContent:  'center',
    alignItems:      'center',
    borderWidth:     1,
    borderColor:     '#2A2A3A',
  },
  textBox:  { flex: 1 },
  title:    { color: '#FFF', fontWeight: '700', fontSize: 14, marginBottom: 2 },
  body:     { color: '#888', fontSize: 13 },
  closeBtn: { padding: 4 },
});