import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useChatStore } from '../../store/chatStore';
import { useEffect } from 'react';
import { useThemeStore } from '../../store/themeStore';
// Badge avec vérification stricte du type
function Badge({ count, colors }: { count: number; colors: any }) {
  if (!count || count <= 0) return null;

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.error ?? '#FF4444',
          borderColor: colors.background,
        },
      ]}
    >
      <Text
        style={[
          styles.badgeText,
          { color: colors.white ?? '#FFF' },
        ]}
      >
        {count > 99 ? '99+' : String(count)}
      </Text>
    </View>
  );
}

// Wrapper pour l'icône avec badge
function IconWithBadge({
  name,
  color,
  size,
  count,
  colors,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  size: number;
  count: number;
  colors: any;
}) {
  return (
    <View style={styles.iconWrapper}>
      <Ionicons name={name} size={size} color={color} />
      <Badge count={count} colors={colors} />
    </View>
  );
}
export default function TabsLayout() {
  const { totalUnread, fetchConversations } = useChatStore();
  const { colors } = useThemeStore();
  useEffect(() => {
    fetchConversations();
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown:             false,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
        tabBarShowLabel: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tabs.Screen
        name="feed"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="explore"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="search-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="create"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="reels"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="play-circle-outline" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="inbox"
        options={{
          tabBarIcon: ({ color, size }) => (
            <IconWithBadge
              name="chatbubbles-outline"
              color={color}
              size={size}
              count={totalUnread}
              colors={colors}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrapper: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },

  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
  },

  badgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
});