import React, { useEffect } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppThemeProvider, useAppTheme } from '../theme/AppTheme';
import AppBackdrop from '../components/AppBackdrop';
import OfflineBanner from '../components/OfflineBanner';
import { PersonalMusicProvider } from '../context/PersonalMusicContext';
import { saveWebCovers } from '../services/saveWebCovers';
import { startSavingIOSCovers } from '../services/iosBookCovers';
import { useAccount, watchAccount } from '../services/bookhavenAuth';
import { watchReaderSync } from '../services/readerSync';
import { migrateReadingHistory } from '../services/readingHistory';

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
        <OfflineBanner />
        <SafeAreaProvider>
          <Stack screenOptions={{
            headerShown: false,
            animation: 'fade_from_bottom',
            contentStyle: { backgroundColor: 'transparent' },
          }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="reader" options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="audiobook" options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="account" />
          </Stack>
        </SafeAreaProvider>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const userId = useAccount((state) => state.session?.user.id);
  useEffect(watchAccount, []);
  useEffect(() => watchReaderSync(userId), [userId]);
  useEffect(() => { migrateReadingHistory(userId).catch(() => {}); }, [userId]);

  useEffect(() => {
    saveWebCovers().catch(() => {});
    return startSavingIOSCovers();
  }, []);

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
