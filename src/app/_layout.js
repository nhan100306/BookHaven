import React from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppThemeProvider, useAppTheme } from '../theme/AppTheme';
import AppBackdrop from '../components/AppBackdrop';
import { PersonalMusicProvider } from '../context/PersonalMusicContext';

function AppStack() {
  const { mode, colors } = useAppTheme();
  const baseTheme = mode === 'dark' ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: 'transparent',
      card: colors.cardPaper,
      text: colors.textPrimary,
      border: colors.borderSoft,
      primary: colors.accentBrown,
    },
  };
  return (
    <ThemeProvider value={navigationTheme}>
      <View style={{ flex: 1, backgroundColor: colors.bgPaper }}>
        <AppBackdrop />
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack screenOptions={{
          headerShown: false,
          animation: 'fade_from_bottom',
          contentStyle: { backgroundColor: 'transparent' },
        }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="reader" options={{ animation: 'slide_from_right' }} />
          <Stack.Screen name="audiobook" options={{ animation: 'slide_from_bottom' }} />
        </Stack>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppThemeProvider>
          <PersonalMusicProvider>
            <AppStack />
          </PersonalMusicProvider>
        </AppThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
