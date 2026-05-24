import { useThemeStore } from '../../store/themeStore';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useChatStore } from '../../store/chatStore';
import { useEffect } from 'react';

function Badge({ count, styles }: { count: number; styles: any }) {
  if (count === 0) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

export default function TabsLayout() {
  const { totalUnread, fetchConversations } = useChatStore();
  const { colors } = useThemeStore();
  const styles = StyleSheet.create({
  badge: {
    position:          'absolute',
    top:               -5,
    right:             -10,
    backgroundColor:   colors.danger,
    borderRadius:      10,
    minWidth:          18,
    height:            18,
    justifyContent:    'center',
    alignItems:        'center',
    paddingHorizontal: 4,
    borderWidth:       2,
    borderColor:       colors.surface,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
});
  // Charger les conversations pour avoir le bon badge dès le démarrage
  useEffect(() => {
    fetchConversations();
  }, []);

  return (
   <Tabs screenOptions={{
        headerShown:             false,
        tabBarStyle:             { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarShowLabel:         false,
        tabBarActiveTintColor:   colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
      }}>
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
        name="reels"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="play-circle-outline" size={size} color={color} />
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
        name="inbox"
        options={{
          tabBarIcon: ({ color, size }) => (
            <View>
              <Ionicons name="chatbubbles-outline" size={size} color={color} />
              <Badge count={totalUnread} styles={styles} />  {/* ← passe styles */}
            </View>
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

