/**
 * hooks/useKeyboardOffset.ts
 * Hook universel pour gérer le clavier sur Android et iOS
 */
import { useState, useEffect } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardOffset() {
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      e => setOffset(e.endCoordinates.height)
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setOffset(0)
    );
    return () => { show.remove(); hide.remove(); };
  }, []);

  return offset;
}