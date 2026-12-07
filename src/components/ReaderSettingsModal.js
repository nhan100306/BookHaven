import React from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import Slider from '@react-native-community/slider';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { READER_THEMES } from '../theme/colors';
import { createThemeStyles, readerAppTheme, useAppTheme } from '../theme/AppTheme';

const LINE_HEIGHT_OPTIONS = [1.2, 1.5, 1.8, 2.0];

export default function ReaderSettingsModal({
  visible,
  onClose,
  fontSize,
  onChangeFontSize,
  lineHeightMultiplier,
  onChangeLineHeight,
  themeId,
  onChangeTheme,
}) {
  const { colors, mode: themeMode } = useAppTheme();
  const styles = themedStyles[themeMode];
  const handleSelectLineHeight = (val) => {
    Haptics.selectionAsync();
    onChangeLineHeight(val);
  };

  const handleSelectTheme = (id) => {
    Haptics.selectionAsync();
    onChangeTheme(id);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop} />
      </TouchableWithoutFeedback>

      <View style={styles.sheetContainer}>
        {/* Thanh kéo nhẹ trên đỉnh modal */}
        <View style={styles.dragHandle} />

        {/* Tiêu đề & nút đóng */}
        <View style={styles.headerRow}>
          <Text style={styles.sheetTitle}>Thoải mái theo cách bạn đọc</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* 1. Tùy chỉnh Cỡ chữ (14pt - 28pt) */}
        <View style={styles.section}>
          <View style={styles.labelRow}>
            <Text style={styles.sectionLabel}>Cỡ chữ</Text>
            <Text style={styles.valueHighlight}>{Math.round(fontSize)} pt</Text>
          </View>

          <View style={styles.sliderRow}>
            <Text style={styles.smallA}>A</Text>
            <Slider
              style={styles.slider}
              minimumValue={14}
              maximumValue={28}
              step={1}
              value={fontSize}
              minimumTrackTintColor={colors.accentAmber}
              maximumTrackTintColor={colors.borderSoft}
              thumbTintColor={colors.accentAmber}
              onValueChange={onChangeFontSize}
            />
            <Text style={styles.largeA}>A</Text>
          </View>

          <View style={styles.sliderTicks}>
            <Text style={styles.tickText}>14 pt</Text>
            <Text style={styles.tickText}>28 pt</Text>
          </View>
        </View>

        {/* 2. Tùy chỉnh Giãn dòng (1.2x - 2.0x) */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Giãn dòng</Text>
          <View style={styles.optionRow}>
            {LINE_HEIGHT_OPTIONS.map((item) => {
              const isSelected = lineHeightMultiplier === item;
              return (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.spacingPill,
                    isSelected && styles.spacingPillActive,
                  ]}
                  activeOpacity={0.85}
                  onPress={() => handleSelectLineHeight(item)}
                >
                  <Text
                    style={[
                      styles.spacingText,
                      isSelected && styles.spacingTextActive,
                    ]}
                  >
                    {item.toFixed(1)}×
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* 3. Tùy chỉnh Màu trang (Ban ngày / Sepia / Ban đêm) */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Màu trang</Text>
          <View style={styles.optionRow}>
            {[readerAppTheme(colors), ...Object.values(READER_THEMES)].map((theme) => {
              const isSelected = themeId === theme.id;
              return (
                <TouchableOpacity
                  key={theme.id}
                  style={[
                    styles.themeCard,
                    { backgroundColor: theme.bg },
                    isSelected && styles.themeCardActive,
                  ]}
                  activeOpacity={0.85}
                  onPress={() => handleSelectTheme(theme.id)}
                >
                  <Text
                    style={[
                      styles.themeLabel,
                      { color: theme.text },
                    ]}
                  >
                    {theme.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Xác nhận tự động lưu */}
        <View style={styles.savedNoteRow}>
          <Ionicons name="checkmark" size={15} color={colors.accentAmber} />
          <Text style={styles.savedNoteText}>
            Đã lưu tùy chọn cho lần đọc sau
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 18, 11, 0.38)',
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: colors.cardPaper,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 30,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 18,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderSoft,
    alignSelf: 'center',
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.cardInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 18,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  valueHighlight: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.accentAmber,
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  slider: {
    flex: 1,
    height: 36,
  },
  smallA: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  largeA: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  sliderTicks: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  tickText: {
    fontSize: 11,
    color: colors.textMuted,
  },
  optionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  spacingPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: colors.cardInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacingPillActive: {
    backgroundColor: colors.action,
  },
  spacingText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  spacingTextActive: {
    color: colors.onAction,
  },
  themeCard: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.borderSoft,
  },
  themeCardActive: {
    borderColor: colors.accentAmber,
    borderWidth: 2.2,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 3,
  },
  savedNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  savedNoteText: {
    fontSize: 12,
    color: colors.textSecondary,
  },
}));
