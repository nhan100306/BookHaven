import React from 'react';
import { useNetworkState } from 'expo-network';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/AppTheme';

export default function OfflineBanner() {
  const { isConnected, isInternetReachable } = useNetworkState();
  const { colors } = useAppTheme();
  if (isConnected !== false && isInternetReachable !== false) return null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: colors.cardInset }}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.label, { color: colors.textPrimary }]}>
        Bạn đang ngoại tuyến
      </Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  label: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
  },
});
