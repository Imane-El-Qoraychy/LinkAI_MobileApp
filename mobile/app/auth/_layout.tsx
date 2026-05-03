/**
 * app/auth/_layout.tsx
 * Layout du groupe auth (login + register)
 */
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}