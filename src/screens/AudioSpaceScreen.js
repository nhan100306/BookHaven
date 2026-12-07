import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import BookCoverImage from '../components/BookCoverImage';
import PersonalMusicPanel from '../components/PersonalMusicPanel';
import { audiobookRoute, canNarrateBook, narrationLabel } from '../utils/bookNarration';
import sampleBooks from '../data/sampleBooks';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import ThemeToggle from '../components/ThemeToggle';

const audioBooks = sampleBooks.filter(canNarrateBook);

export default function AudioSpaceScreen() {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const params = useLocalSearchParams();
  const mode = params.mode === 'personal' ? 'personal' : 'books';
  const setMode = (value) => router.setParams({ mode: value });

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.eyebrow}>KHÔNG GIAN ÂM THANH</Text>
        <View style={styles.titleRow}>
          <Text style={[styles.title, titleFont]}>Âm thanh bên trang sách</Text>
          <ThemeToggle />
        </View>

        <View style={styles.segment}>
          <Segment styles={styles} title="Sách nói" active={mode === 'books'} onPress={() => setMode('books')} />
          <Segment styles={styles} title="Nhạc cá nhân" active={mode === 'personal'} onPress={() => setMode('personal')} />
        </View>

        {mode === 'books' && (
          <>
            <View style={styles.listHeading}><Text style={styles.sectionTitle}>Sách có thể nghe</Text></View>
            {audioBooks.length ? audioBooks.map((book) => (
              <TouchableOpacity key={book.id} style={styles.audioRow} accessibilityRole="button" onPress={() => router.push(audiobookRoute(book))}>
                <View style={styles.rowIcon}><BookCoverImage book={book} style={styles.rowCover} /></View>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{book.title}</Text>
                  <Text style={styles.rowSub}>{book.author} · {book.content_kind === 'book_info' || book.content_kind === 'summary' ? `${book.badge_text} · ` : ''}{narrationLabel(book)}</Text>
                </View>
                <Ionicons name="play-circle" size={26} color={colors.accentAmber} />
              </TouchableOpacity>
            )) : (
              <View style={styles.emptyCard}>
                <Ionicons name="headset-outline" size={23} color={colors.accentAmber} />
                <Text style={styles.emptyTitle}>Chưa có bản sách nói</Text>
                <Text style={styles.emptyText}>Sách có nội dung đọc sẽ hiện ở đây.</Text>
              </View>
            )}
          </>
        )}
        {mode === 'personal' && <PersonalMusicPanel />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Segment({ styles, title, active, onPress }) {
  return <TouchableOpacity style={[styles.segmentButton, active && styles.segmentButtonActive]} onPress={onPress}><Text style={[styles.segmentText, active && styles.segmentTextActive]}>{title}</Text></TouchableOpacity>;
}

const themedStyles = createThemeStyles((colors) => ({
  container: { flex: 1 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 15, paddingBottom: 28 },
  eyebrow: { color: colors.accentAmber, fontSize: 10, fontWeight: '800', letterSpacing: 1.4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, marginRight: 12, color: colors.textPrimary, fontSize: 29, lineHeight: 33, fontWeight: '800', marginTop: 7 },
  segment: { flexDirection: 'row', backgroundColor: colors.cardInset, padding: 4, borderRadius: 14, marginTop: 17 },
  segmentButton: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 10 },
  segmentButtonActive: { backgroundColor: colors.cardPaper, elevation: 1 },
  segmentText: { color: colors.textSecondary, fontSize: 11, fontWeight: '700' },
  segmentTextActive: { color: colors.accentBrown },
  sectionTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 17 },
  audioRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.cardPaper, padding: 11, borderRadius: 14, marginTop: 9, borderWidth: 1, borderColor: colors.borderSoft },
  rowIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cardInset, borderRadius: 11 },
  rowCover: { width: 27, height: 39, borderRadius: 3 },
  rowText: { flex: 1 },
  rowTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  rowSub: { color: colors.textSecondary, fontSize: 9, marginTop: 3 },
  emptyCard: { alignItems: 'center', gap: 7, backgroundColor: colors.cardPaper, padding: 22, borderRadius: 16, marginTop: 9, borderWidth: 1, borderColor: colors.borderSoft },
  emptyTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  emptyText: { color: colors.textSecondary, fontSize: 10, textAlign: 'center', lineHeight: 15 },
  listHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 19, marginBottom: 8 },
}));
