import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, Text, StyleSheet } from 'react-native';
import { useNotificationStore } from '../../store/notificationStore';

function Badge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
}

export default function TabsLayout() {
  const { unreadMessages, unreadNotifs, resetMessages } = useNotificationStore();

  return (
    <Tabs screenOptions={{
      headerShown:             false,
      tabBarStyle:             { backgroundColor: '#0E0E16', borderTopColor: '#1A1A2E' },
      tabBarShowLabel:         false,
      tabBarActiveTintColor:   '#6C63FF',
      tabBarInactiveTintColor: '#555',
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
        name="create"
        options={{
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle-outline" size={size} color={color} />
          ),
        }}
      />

      {/* <Tabs.Screen
        name="inbox"
        options={{
          tabBarIcon: ({ color, size, focused }) => (
            <View>
              <Ionicons name="chatbubbles-outline" size={size} color={color} />
              <Badge count={unreadMessages} />
            </View>
          ),
          listeners: {
            tabPress: () => resetMessages(),
          },
        }}
      /> */}
        

      <Tabs.Screen
        name="inbox"
        listeners={{
          tabPress: () => resetMessages(),
        }}
        options={{
          tabBarIcon: ({ color, size }) => (
            <View>
              <Ionicons name="chatbubbles-outline" size={size} color={color} />
              <Badge count={unreadMessages} />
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

const styles = StyleSheet.create({
  badge: {
    position:        'absolute',
    top:             -4,
    right:           -8,
    backgroundColor: '#FF4444',
    borderRadius:    10,
    minWidth:        18,
    height:          18,
    justifyContent:  'center',
    alignItems:      'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
});