import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import useAccountStorage from '../hooks/useAccountStorage';
import { Ionicons } from '@expo/vector-icons';
import sampleBooks, { bookCategories } from '../data/sampleBooks';
import BookSpineCarousel from '../components/BookSpineCarousel';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import ThemeToggle from '../components/ThemeToggle';
import { readerRoute } from '../utils/readerRoute';
import { audiobookRoute } from '../utils/bookNarration';

const AGE_FILTERS = ['Mọi lứa tuổi', 'Trẻ em', 'Thanh thiếu niên', 'Người trưởng thành', 'Trung niên'];
const FAVORITES_KEY = '@bookhaven_favorites';

const FilterPill = ({ styles, title, selected, onPress }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    style={[styles.filterPill, selected && styles.filterPillSelected]}
  >
    <Text style={[styles.filterText, selected && styles.filterTextSelected]}>{title}</Text>
  </TouchableOpacity>
);

export default function ExploreScreen() {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const router = useRouter();
  const storage = useAccountStorage();
  const [query, setQuery] = useState('');
  const [ageFilter, setAgeFilter] = useState(AGE_FILTERS[0]);
  const [categoryFilter, setCategoryFilter] = useState('Tất cả');
  const [favoriteIds, setFavoriteIds] = useState([]);

  useFocusEffect(useCallback(() => {
    let mounted = true;
    storage.getItem(FAVORITES_KEY).then((saved) => {
      if (mounted) setFavoriteIds(saved ? JSON.parse(saved) : []);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [storage]));

  const filteredBooks = useMemo(() => sampleBooks.filter((book) => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const matchesQuery = !normalizedQuery || `${book.title || ''} ${book.original_title || ''} ${book.author || ''}`.toLocaleLowerCase().includes(normalizedQuery);
    const matchesAge = ageFilter === AGE_FILTERS[0]
      || book.age_groups?.includes(ageFilter)
      || book.reading_level === ageFilter;
    const matchesCategory = categoryFilter === 'Tất cả' || book.category === categoryFilter;
    return matchesQuery && matchesAge && matchesCategory;
  }), [query, ageFilter, categoryFilter]);

  const openBook = (book, listen = false) => router.push(listen ? audiobookRoute(book) : readerRoute(book));

  const toggleFavorite = (book) => {
    const nextIds = favoriteIds.includes(book.id)
      ? favoriteIds.filter((id) => id !== book.id)
      : [...favoriteIds, book.id];
    setFavoriteIds(nextIds);
    storage.setItem(FAVORITES_KEY, JSON.stringify(nextIds)).catch(() => {});
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topLine}>
          <View style={styles.topBadge}>
            <Ionicons name="sparkles" size={13} color={colors.accentAmber} />
            <Text style={styles.topBadgeText}>GÓC ĐỌC MỖI NGÀY</Text>
          </View>
          <TouchableOpacity style={styles.libraryButton} onPress={() => setCategoryFilter('Tất cả')} accessibilityLabel="Xóa lọc thể loại">
            <Ionicons name="albums-outline" size={17} color={colors.accentBrown} />
            <Text style={styles.libraryButtonText}>Kệ sách</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.brandLockup}>
          <View style={styles.brandIcon}><Ionicons name="book" size={18} color={colors.onAction} /></View>
          <View>
            <Text style={styles.brandTitle}>BOOKHAVEN</Text>
            <Text style={styles.brandCaption}>MỞ TRANG SÁCH, MỞ THẾ GIỚI</Text>
          </View>
        </View>

        <View style={styles.introRow}>
          <View style={styles.introCopy}>
            <Text style={styles.eyebrow}>KỆ SÁCH CỦA BẠN</Text>
            <Text style={[styles.title, titleFont]}>Chọn một câu chuyện</Text>
            <Text style={styles.subtitle}>Lướt bìa sách và tìm cuốn hợp với tâm trạng hôm nay.</Text>
          </View>
          <ThemeToggle />
        </View>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={19} color={colors.textSecondary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Tìm sách hoặc tác giả"
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query ? <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Xóa từ khóa"><Ionicons name="close-circle" size={18} color={colors.textMuted} /></TouchableOpacity> : null}
        </View>

        <View style={styles.suggestionRow}>
          <Ionicons name="bulb-outline" size={14} color={colors.accentAmber} />
          <Text style={styles.suggestion}>Gợi ý hôm nay: Truyện Kiều · Nguyễn Du</Text>
        </View>

        <View style={styles.filterSection}>
          <View style={styles.filterHeading}>
            <Text style={styles.filterTitle}>Thể loại</Text>
            <Text style={styles.filterHint}>Chọn một chủ đề</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            {bookCategories.map((filter) => (
              <FilterPill styles={styles} key={filter} title={filter} selected={categoryFilter === filter} onPress={() => setCategoryFilter(filter)} />
            ))}
          </ScrollView>
        </View>

        <View style={styles.filterSection}>
          <View style={styles.filterHeading}>
            <Text style={styles.filterTitle}>Độ tuổi</Text>
            <Ionicons name="options-outline" size={16} color={colors.textMuted} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ageRow}>
            {AGE_FILTERS.map((filter) => (
              <FilterPill styles={styles} key={filter} title={filter} selected={ageFilter === filter} onPress={() => setAgeFilter(filter)} />
            ))}
          </ScrollView>
        </View>

        <View style={styles.resultsHeader}>
          <View>
            <Text style={styles.resultsTitle}>Lướt sách</Text>
            <Text style={styles.resultsSubtitle}>Chạm vào cuốn ở giữa để mở đọc</Text>
          </View>
          <View style={styles.countPill}><Text style={styles.resultCount}>{filteredBooks.length} CUỐN</Text></View>
        </View>

        <View style={styles.shelfScene}>
          <View style={styles.carouselWrap}>
            <BookSpineCarousel
              key={filteredBooks.map((book) => book.id).join('|')}
              books={filteredBooks}
              onOpenBook={openBook}
              favoriteIds={favoriteIds}
              onToggleFavorite={toggleFavorite}
            />
          </View>
          <View pointerEvents="none" style={styles.shelfFront}>
            <View style={styles.shelfHighlight} />

          </View>
        </View>

        <View style={styles.footerNote}>
          <Ionicons name="hand-left-outline" size={14} color={colors.accentBrown} />
          <Text style={styles.footerNoteText}>Vuốt ngang để lật qua từng cuốn sách</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  safeArea: { flex: 1 },
  content: { width: '100%', maxWidth: 1040, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 10, paddingBottom: 24 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.cardInset, borderWidth: 1, borderColor: colors.borderSoft },
  topBadgeText: { color: colors.accentBrown, fontSize: 8, fontWeight: '800', letterSpacing: 0.65 },
  libraryButton: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.cardPaper, borderWidth: 1, borderColor: colors.borderSoft },
  libraryButtonText: { color: colors.accentBrown, fontSize: 10, fontWeight: '700' },
  brandLockup: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  brandIcon: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.action, transform: [{ rotate: '-8deg' }] },
  brandTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '900', letterSpacing: 2 },
  brandCaption: { color: colors.textSecondary, fontSize: 7, fontWeight: '800', letterSpacing: 1.5, marginTop: 1 },
  introRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  introCopy: { flex: 1, paddingRight: 8 },
  eyebrow: { color: colors.accentAmber, fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: colors.textPrimary, fontSize: 27, lineHeight: 30, fontWeight: '900', marginTop: 4 },
  subtitle: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 5, maxWidth: 290 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 9, height: 44, borderRadius: 15, backgroundColor: colors.cardPaper, borderWidth: 1, borderColor: colors.borderSoft, paddingHorizontal: 13, marginTop: 13, shadowColor: '#684F36', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  searchInput: { flex: 1, fontSize: 13, color: colors.textPrimary, paddingVertical: 0 },
  suggestionRow: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 2, marginTop: 6 },
  suggestion: { color: colors.accentBrown, fontSize: 10, fontWeight: '600' },
  filterSection: { marginTop: 12 },
  filterHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  filterTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  filterHint: { color: colors.textMuted, fontSize: 9 },
  categoryRow: { gap: 7, paddingTop: 7, paddingRight: 18 },
  ageRow: { gap: 7, paddingTop: 7, paddingRight: 18 },
  filterPill: { paddingHorizontal: 11, paddingVertical: 7, backgroundColor: colors.cardPaper, borderWidth: 1, borderColor: colors.borderSoft, borderRadius: 10 },
  filterPillSelected: { backgroundColor: colors.action, borderColor: colors.action, shadowColor: colors.action, shadowOpacity: 0.16, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  filterText: { color: colors.textSecondary, fontWeight: '700', fontSize: 10 },
  filterTextSelected: { color: colors.onAction },
  resultsHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 19, marginBottom: 8, paddingHorizontal: 2 },
  resultsTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '900' },
  resultsSubtitle: { color: colors.textSecondary, fontSize: 10, marginTop: 2 },
  countPill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, backgroundColor: colors.cardPaper, borderWidth: 1, borderColor: colors.borderSoft },
  resultCount: { color: colors.accentBrown, fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
  shelfScene: { minHeight: 410, paddingTop: 2, paddingBottom: 22 },
  carouselWrap: { zIndex: 2, paddingTop: 2 },
  shelfFront: { position: 'absolute', height: 25, left: 0, right: 0, bottom: 112, backgroundColor: colors.woodShelf, borderTopWidth: 3, borderTopColor: colors.woodHighlight, borderBottomWidth: 4, borderBottomColor: colors.woodDark, shadowColor: colors.woodDark, shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.2, shadowRadius: 7, elevation: 4 },
  shelfHighlight: { height: 3, width: '100%', backgroundColor: 'rgba(246,244,205,0.62)' },
  footerNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10 },
  footerNoteText: { color: colors.accentBrown, fontSize: 10, fontWeight: '700' },
}));
