import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useChatStore } from '../../store/chatStore';
import { useEffect } from 'react';

// Badge avec vérification stricte du type
function Badge({ count }: { count: number }) {
  if (!count || count <= 0) return null;

  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>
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
}: {
  name:  keyof typeof Ionicons.glyphMap;
  color: string;
  size:  number;
  count: number;
}) {
  return (
    <View style={styles.iconWrapper}>
      <Ionicons name={name} size={size} color={color} />
      <Badge count={count} />
    </View>
  );
}

export default function TabsLayout() {
  const { totalUnread, fetchConversations } = useChatStore();

  useEffect(() => {
    fetchConversations();
  }, []);

  return (
    <Tabs
      screenOptions={{
        headerShown:             false,
        tabBarStyle:             { backgroundColor: '#0E0E16', borderTopColor: '#1A1A2E' },
        tabBarShowLabel:         false,
        tabBarActiveTintColor:   '#6C63FF',
        tabBarInactiveTintColor: '#555',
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
    width:          32,
    height:         32,
    justifyContent: 'center',
    alignItems:     'center',
  },
  badge: {
    position:          'absolute',
    top:               -5,
    right:             -10,
    backgroundColor:   '#FF4444',
    borderRadius:      10,
    minWidth:          18,
    height:            18,
    justifyContent:    'center',
    alignItems:        'center',
    paddingHorizontal: 4,
    borderWidth:       2,
    borderColor:       '#0E0E16',
  },
  badgeText: {
    color:      '#FFF',
    fontSize:   10,
    fontWeight: '800',
  },
});