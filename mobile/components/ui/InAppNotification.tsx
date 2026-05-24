/**
 * components/ui/InAppNotification.tsx
 * Banner de notification in-app
 */
import { useThemeStore } from '../../store/themeStore';
import { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  Animated, Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNotificationStore } from '../../store/notificationStore';

const ICON_MAP: Record<string, keyof typeof Ionicons.glyphMap> = {
  heart:          'heart',
  chatbubble:     'chatbubble',
  chatbubbles:    'chatbubbles',
  'person-add':   'person-add',
  call:           'call',
  mic:            'mic',
  image:          'image',
  at:             'at',
  notifications:  'notifications',
};

interface Props {
  onPress?: (navigateTo: string | null) => void;
}

export default function InAppNotificationBanner({ onPress }: Props) {
  const {
    bannerVisible, bannerTitle, bannerBody,
    bannerIcon, bannerNav, bannerDuration,
    hideBanner,
  } = useNotificationStore();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  container: {
    position:      'absolute',
    top:           50,
    left:          16,
    right:         16,
    zIndex:        9999,
    shadowColor:   '#000',
    shadowOffset:  { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius:  8,
    elevation:     10,
  },
  content: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.surface2,
    borderRadius:    16,
    padding:         14,
    gap:             12,
    borderWidth:     1,
    borderColor:     colors.border,
  },
  iconBox:  { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  textBox:  { flex: 1 },
  title:    { color: colors.text, fontWeight: '700', fontSize: 14, marginBottom: 2 },
  body:     { color: colors.textSecondary, fontSize: 13, lineHeight: 18 },
  closeBtn: { padding: 4 },
});

  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity    = useRef(new Animated.Value(0)).current;
  //const timer      = useRef<ReturnType<typeof setTimeout>>();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (bannerVisible) {
      if (timer.current) clearTimeout(timer.current);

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

      timer.current = setTimeout(hide, bannerDuration);
    }
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [bannerVisible, bannerDuration]);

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
    ]).start(() => hideBanner());
  };

  if (!bannerVisible) return null;

  const iconName = ICON_MAP[bannerIcon] ?? 'notifications';

  return (
    <Animated.View style={[styles.container, { transform: [{ translateY }], opacity }]}>
      <TouchableOpacity
        style={styles.content}
        onPress={() => { hide(); onPress?.(bannerNav); }}
        activeOpacity={0.9}
      >
        <View style={styles.iconBox}>
          <Ionicons name={iconName} size={22} color={colors.primary} />
        </View>
        <View style={styles.textBox}>
          <Text style={styles.title} numberOfLines={1}>{bannerTitle}</Text>
          <Text style={styles.body}  numberOfLines={2}>{bannerBody}</Text>
        </View>
        <TouchableOpacity onPress={hide} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close" size={16} color={colors.textMuted} />
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
}

