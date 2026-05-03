import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown:            false,
      tabBarStyle:            { backgroundColor: '#0E0E16', borderTopColor: '#1A1A2E' },
      tabBarShowLabel:        false,
      tabBarActiveTintColor:  '#6C63FF',
      tabBarInactiveTintColor:'#555',
    }}>
      <Tabs.Screen name="feed"    options={{ tabBarIcon: ({ color, size }) => <Ionicons name="home-outline"        size={size} color={color} /> }} />
      <Tabs.Screen name="explore" options={{ tabBarIcon: ({ color, size }) => <Ionicons name="search-outline"      size={size} color={color} /> }} />
      <Tabs.Screen name="create"  options={{ tabBarIcon: ({ color, size }) => <Ionicons name="add-circle-outline"  size={size} color={color} /> }} />
      <Tabs.Screen name="inbox"   options={{ tabBarIcon: ({ color, size }) => <Ionicons name="chatbubbles-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ tabBarIcon: ({ color, size }) => <Ionicons name="person-outline"      size={size} color={color} /> }} />
    </Tabs>
  );
}