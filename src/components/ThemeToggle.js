import React from 'react';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';

export default function ThemeToggle() {
  const { colors, mode, toggleMode } = useAppTheme();
  const isDark = mode === 'dark';

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={isDark ? 'Bật giao diện sáng' : 'Bật giao diện tối'}
      style={themedStyles[mode].button}
      onPress={toggleMode}
    >
      <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={21} color={colors.accentBrown} />
    </TouchableOpacity>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    backgroundColor: colors.cardPaper,
  },
}));
