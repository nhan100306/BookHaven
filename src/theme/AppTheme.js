import React, { createContext, useContext, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { useReaderSettings } from '../stores/useReaderSettings';
import { APP_COLORS, DARK_COLORS } from './colors';

const palettes = { light: APP_COLORS, dark: DARK_COLORS };
const fonts = { Lora: Lora_400Regular };
const titleFont = { fontFamily: 'Lora', fontWeight: '400' };
const AppThemeContext = createContext(null);

export function AppThemeProvider({ children }) {
  const load = useReaderSettings((state) => state.load);
  const [fontsLoaded] = useFonts(fonts);
  useEffect(() => { load(); }, [load]);

  return (
    <AppThemeContext.Provider value={fontsLoaded ? titleFont : undefined}>
      {children}
    </AppThemeContext.Provider>
  );
}

export function useAppTheme() {
  const mode = useReaderSettings((state) => state.mode) ?? 'light';
  const toggleMode = useReaderSettings((state) => state.toggleMode);
  return { mode, colors: palettes[mode], titleFont: useContext(AppThemeContext), toggleMode };
}

export function createThemeStyles(factory) {
  return {
    light: StyleSheet.create(factory(palettes.light)),
    dark: StyleSheet.create(factory(palettes.dark)),
  };
}

export function readerAppTheme(colors) {
  return {
    id: 'app',
    label: 'Theo ứng dụng',
    bg: colors.bgPaper,
    text: colors.textPrimary,
    subText: colors.textSecondary,
    cardBg: colors.cardInset,
  };
}
