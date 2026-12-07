import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import sampleBooks from '../data/sampleBooks';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import ThemeToggle from '../components/ThemeToggle';
import BookCoverImage from '../components/BookCoverImage';
import { readerRoute } from '../utils/readerRoute';

const HISTORY_KEY = '@bookhaven_history';
const TIME_KEY = '@bookhaven_reading_time';
const READ_EVENTS_KEY = '@bookhaven_read_events';

export default function HistoryScreen() {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const [history, setHistory] = useState([]);
  const [minutesRead, setMinutesRead] = useState(0);
  const [daysRead, setDaysRead] = useState(0);

  useFocusEffect(useCallback(() => {
    let active = true;
    Promise.all([AsyncStorage.getItem(HISTORY_KEY), AsyncStorage.getItem(TIME_KEY), AsyncStorage.getItem(READ_EVENTS_KEY)]).then(([savedHistory, savedTime, savedEvents]) => {
      if (!active) return;
      const entries = savedHistory ? JSON.parse(savedHistory) : [];
      setHistory(entries.flatMap((entry) => {
        const book = sampleBooks.find((sample) => sample.id === entry.id || sample.title === entry.title);
        return book ? [{ ...entry, id: book.id, coverId: book.id, title: book.title, author: book.author, category: book.category, description: book.description, total_pages: book.total_pages }] : [];
      }));
      setMinutesRead(Math.floor(Number(savedTime || 0) / 60));
      const events = savedEvents ? JSON.parse(savedEvents) : [];
      setDaysRead(new Set(events.map((item) => new Date(item).toDateString())).size);
    }).catch(() => {});
    return () => { active = false; };
  }, []));

  const openItem = (item) => {
    const book = sampleBooks.find((sample) => sample.id === item.id);
    if (book) router.push(readerRoute(book));
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <Text style={styles.eyebrow}>DẤU TRANG CỦA BẠN</Text>
          <ThemeToggle />
        </View>
        <Text style={[styles.title, titleFont]}>Những trang đã qua</Text>
        <Text style={styles.subtitle}>Mỗi ngày một chút, một thế giới được mở ra.</Text>

        <View style={styles.statsCard}>
          <Stat styles={styles} colors={colors} icon="book-outline" value={history.length} label="Cuốn đã đọc" />
          <View style={styles.statDivider} />
          <Stat styles={styles} colors={colors} icon="time-outline" value={`${minutesRead} phút`} label="Thời gian đọc" />
          <View style={styles.statDivider} />
          <Stat styles={styles} colors={colors} icon="calendar-outline" value={daysRead} label="Ngày đọc" />
        </View>

        <Text style={styles.sectionTitle}>Gần đây</Text>
        {history.length ? history.map((item) => {
          const book = sampleBooks.find((sample) => sample.id === item.coverId || sample.id === item.id || sample.title === item.title);
          if (!book) return null;
          return (
            <View key={`${item.id}-${item.openedAt}`} style={styles.historyCard}>
              <BookCoverImage book={book} style={styles.bookCover} />
              <View style={styles.bookInfo}>
                <Text style={styles.category}>{book.category.toLocaleUpperCase()}</Text>
                <Text style={styles.bookTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.bookMeta}>{item.author || book.author}{book.content_kind === 'summary' ? ' · Tóm tắt' : ''}</Text>
                <Text style={styles.lastRead}>Mở gần đây · {formatDate(item.openedAt)}</Text>
              </View>
              <TouchableOpacity style={styles.continueButton} onPress={() => openItem(item)}>
                <Text style={styles.continueText}>Đọc tiếp</Text>
              </TouchableOpacity>
            </View>
          );
        }) : (
          <View style={styles.emptyCard}>
            <Ionicons name="library-outline" size={28} color={colors.accentAmber} />
            <Text style={styles.emptyTitle}>Lịch sử đọc sẽ hiện ở đây</Text>
            <Text style={styles.emptyText}>Mở một cuốn sách để lưu lại hành trình của bạn.</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ styles, colors, icon, value, label }) {
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={16} color={colors.accentAmber} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'vừa mở' : date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

const themedStyles = createThemeStyles((colors) => ({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24 },
  eyebrow: { fontSize: 10, letterSpacing: 1.3, color: colors.accentAmber, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', marginTop: 6 },
  subtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  statsCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', backgroundColor: colors.cardInset, borderRadius: 17, paddingVertical: 14, marginTop: 17 },
  stat: { alignItems: 'center', gap: 3, minWidth: 70 },
  statValue: { color: colors.accentBrown, fontSize: 17, fontWeight: '800' },
  statLabel: { color: colors.textSecondary, fontSize: 9 },
  statDivider: { width: 1, height: 38, backgroundColor: 'rgba(91,62,43,0.17)' },
  sectionTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800', marginTop: 20, marginBottom: 9 },
  historyCard: { flexDirection: 'row', alignItems: 'center', padding: 10, backgroundColor: colors.cardPaper, borderRadius: 15, marginBottom: 10, borderWidth: 1, borderColor: colors.borderSoft, elevation: 2, shadowColor: '#3C2B20', shadowOpacity: 0.08, shadowRadius: 5, shadowOffset: { width: 0, height: 3 } },
  bookCover: { width: 54, height: 76, borderRadius: 6, backgroundColor: colors.cardInset },
  bookInfo: { flex: 1, marginLeft: 11, marginRight: 5 },
  category: { fontSize: 8, color: colors.accentAmber, fontWeight: '800', letterSpacing: 0.5 },
  bookTitle: { fontSize: 13, color: colors.textPrimary, fontWeight: '800', marginTop: 3 },
  bookMeta: { fontSize: 10, color: colors.textSecondary, marginTop: 2 },
  lastRead: { fontSize: 9, color: colors.textMuted, marginTop: 5 },
  continueButton: { backgroundColor: colors.action, borderRadius: 15, paddingHorizontal: 11, paddingVertical: 8 },
  continueText: { color: colors.onAction, fontSize: 10, fontWeight: '800' },
  emptyCard: { alignItems: 'center', backgroundColor: colors.cardPaper, borderRadius: 16, padding: 24, gap: 7 },
  emptyTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: 11, textAlign: 'center' },
}));
