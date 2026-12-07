import React, { useLayoutEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet } from 'react-native';
import { Tabs, useIsFocused } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../theme/AppTheme';
import useReducedMotion from '../../hooks/useReducedMotion';
import { useAccount } from '../../services/bookhavenAuth';

const TAB_ICONS = {
  index: ['book-outline', 'book'],
  explore: ['search-outline', 'search'],
  audio: ['headset-outline', 'headset'],
  history: ['time-outline', 'time'],
};

function TabScene({ children }) {
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(1));

  useLayoutEffect(() => {
    if (!focused || reducedMotion) {
      opacity.setValue(1);
      return;
    }

    opacity.setValue(0.8);
    const entrance = Animated.timing(opacity, {
      toValue: 1,
      duration: 160,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    entrance.start();
    return () => entrance.stop();
  }, [focused, opacity, reducedMotion]);

  return (
    <Animated.View
      aria-hidden={!focused}
      style={[styles.scene, !focused && styles.hidden, { opacity }]}
    >
      {children}
    </Animated.View>
  );
}

function AccountTabScene({ children, routeName }) {
  const userId = useAccount((state) => state.session?.user.id);
  return <TabScene key={routeName === 'audio' ? 'audio' : userId ?? 'guest'}>{children}</TabScene>;
}

const renderTabScene = ({ children, route }) => <AccountTabScene routeName={route.name}>{children}</AccountTabScene>;

const styles = StyleSheet.create({
  scene: { flex: 1 },
  hidden: { display: 'none' },
});

export default function TabLayout() {
  const { colors } = useAppTheme();
  return (
    <Tabs
      screenLayout={renderTabScene}
      screenOptions={({ route }) => ({
        headerShown: false,
        animation: 'none',
        sceneStyle: { backgroundColor: 'transparent' },
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.accentBrown,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 7, backgroundColor: colors.cardPaper, borderTopColor: colors.borderSoft },
        tabBarLabelStyle: { fontSize: 9, fontWeight: '700' },
        tabBarIcon: ({ color, focused }) => {
          const [outline, filled] = TAB_ICONS[route.name] || TAB_ICONS.index;
          return <Ionicons name={focused ? filled : outline} size={20} color={color} />;
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Tủ sách' }} />
      <Tabs.Screen name="explore" options={{ title: 'Khám phá' }} />
      <Tabs.Screen name="audio" options={{ title: 'Sách nói' }} />
      <Tabs.Screen name="history" options={{ title: 'Lịch sử' }} />
    </Tabs>
  );
}
