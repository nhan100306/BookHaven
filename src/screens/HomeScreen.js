import React, { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import ThemeToggle from '../components/ThemeToggle';
import BookSpineCarousel from '../components/BookSpineCarousel';
import sampleBooks, { bookCategories } from '../data/sampleBooks';
import { readerRoute } from '../utils/readerRoute';
import { audiobookRoute } from '../utils/bookNarration';

const FAVORITES_KEY = '@bookhaven_favorites';
const LAST_READ_KEY = '@bookhaven_last_read';
const HISTORY_KEY = '@bookhaven_history';
const READ_EVENTS_KEY = '@bookhaven_read_events';

export default function HomeScreen() {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const router = useRouter();
  const [books] = useState(sampleBooks);
  const [loading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [lastReadBook, setLastReadBook] = useState(null);

  useEffect(() => {
    AsyncStorage.multiGet([FAVORITES_KEY, LAST_READ_KEY]).then(([favorites, lastRead]) => {
      if (favorites?.[1]) setFavoriteIds(JSON.parse(favorites[1]));
      if (lastRead?.[1]) setLastReadBook(JSON.parse(lastRead[1]));
    }).catch(() => {});
  }, []);

  // Lọc sách theo tab thể loại & từ khóa tìm kiếm
  const filteredBooks = useMemo(() => {
    return books.filter((book) => {
      const matchCategory = selectedCategory === 'Tất cả' || book.category === selectedCategory;
      const matchFavorite = !showFavorites || favoriteIds.includes(book.id);
      const keyword = searchQuery.trim().toLowerCase();
      const matchSearch =
        !keyword ||
        (book.title || '').toLowerCase().includes(keyword) ||
        (book.original_title || '').toLowerCase().includes(keyword) ||
        (book.author || '').toLowerCase().includes(keyword);
      return matchCategory && matchFavorite && matchSearch;
    });
  }, [books, selectedCategory, searchQuery, showFavorites, favoriteIds]);

  const handleOpenBook = (book, listen = false) => {
    if (listen) {
      router.push(audiobookRoute(book));
      return;
    }
    AsyncStorage.setItem(LAST_READ_KEY, JSON.stringify({ id: book.id, title: book.title })).catch(() => {});
    AsyncStorage.getItem(HISTORY_KEY).then((saved) => {
      const history = saved ? JSON.parse(saved) : [];
      const coverBook = sampleBooks.find((sample) => sample.title.toLocaleLowerCase() === (book.title || '').toLocaleLowerCase()) || sampleBooks[0];
      const nextHistory = [{ id: book.id, title: book.title, author: book.author, category: book.category, description: book.description, total_pages: book.total_pages, coverId: coverBook.id, openedAt: new Date().toISOString() }, ...history.filter((item) => item.id !== book.id)].slice(0, 30);
      return AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(nextHistory));
    }).catch(() => {});
    AsyncStorage.getItem(READ_EVENTS_KEY).then((saved) => {
      const events = saved ? JSON.parse(saved) : [];
      return AsyncStorage.setItem(READ_EVENTS_KEY, JSON.stringify([new Date().toISOString(), ...events].slice(0, 100)));
    }).catch(() => {});
    setLastReadBook({ id: book.id, title: book.title });
    router.push(readerRoute(book));
  };

  const toggleFavorite = (book) => {
    const nextIds = favoriteIds.includes(book.id)
      ? favoriteIds.filter((id) => id !== book.id)
      : [...favoriteIds, book.id];
    setFavoriteIds(nextIds);
    AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(nextIds)).catch(() => {});
  };

  const resumeBook = books.find((book) => book.id === lastReadBook?.id);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Header thương hiệu BookHaven */}
        <View style={styles.header}>
          <View style={styles.themeControl}><ThemeToggle /></View>
          <Text style={styles.subBrand}>GÓC ĐỌC THƯ GIÃN CỦA BẠN</Text>
          <Text style={[styles.brandTitle, titleFont]}>BookHaven</Text>
          <Text style={styles.tagline}>Mở một cuốn sách, mở một thế giới.</Text>
          {resumeBook ? (
            <TouchableOpacity style={styles.resumeButton} onPress={() => handleOpenBook(resumeBook)}>
              <Ionicons name="play-circle" size={17} color={colors.accentBrown} />
              <Text style={styles.resumeText}>Đọc tiếp: {resumeBook.title}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Thanh tìm kiếm bo tròn êm mắt */}
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={18} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên sách, tác giả..."
            placeholderTextColor={colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.favoriteFilter, showFavorites && styles.favoriteFilterActive]}
          onPress={() => setShowFavorites((value) => !value)}
        >
          <Ionicons name={showFavorites ? 'heart' : 'heart-outline'} size={15} color={showFavorites ? colors.onAction : colors.accentBrown} />
          <Text style={[styles.favoriteFilterText, showFavorites && styles.favoriteFilterTextActive]}>Yêu thích</Text>
        </TouchableOpacity>

        {/* Thanh tab lọc thể loại nằm phía trên hàng gáy sách */}
        <View style={styles.tabsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsScroll}
          >
            {bookCategories.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.tabPill, isActive && styles.tabPillActive]}
                  activeOpacity={0.8}
                  onPress={() => setSelectedCategory(cat)}
                >
                  <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                    {cat.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Khu vực kệ lướt gáy sách 3D */}
        <View style={styles.carouselSection}>
          <View style={styles.carouselStage}>
            <View pointerEvents="none" style={styles.stageShelf}>
              <View style={styles.stageShelfTrim} />
              <View style={styles.stageShelfShade} />
            </View>
            {loading ? (
              <View style={styles.loaderBox}>
                <ActivityIndicator size="large" color={colors.accentBrown} />
                <Text style={styles.loaderText}>Đang xếp sách lên kệ...</Text>
              </View>
            ) : (
              <BookSpineCarousel
                key={filteredBooks.map((book) => book.id).join('|')}
                books={filteredBooks}
                onOpenBook={handleOpenBook}
                favoriteIds={favoriteIds}
                onToggleFavorite={toggleFavorite}
              />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  safeArea: { flex: 1 },
  content: { width: '100%', maxWidth: 1040, alignSelf: 'center', paddingBottom: 20 },
  themeControl: { position: 'absolute', top: 10, right: 16, zIndex: 1 },
  header: {
    alignItems: 'center',
    paddingTop: 19,
    paddingHorizontal: 20,
  },
  subBrand: {
    fontSize: 10,
    maxWidth: '67%',
    textAlign: 'center',
    fontWeight: '700',
    letterSpacing: 1.5,
    color: colors.accentAmber,
  },
  brandTitle: {
    fontSize: 36,
    fontWeight: '800',
    color: colors.textPrimary,
    marginTop: 2,
  },
  tagline: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  resumeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 16,
    backgroundColor: colors.cardPaper,
  },
  resumeText: { color: colors.accentBrown, fontSize: 12, fontWeight: '700' },
  favoriteFilter: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    marginRight: 24,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: colors.cardPaper,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  favoriteFilterActive: { backgroundColor: colors.action, borderColor: colors.action },
  favoriteFilterText: { color: colors.accentBrown, fontSize: 12, fontWeight: '700' },
  favoriteFilterTextActive: { color: colors.onAction },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardPaper,
    marginHorizontal: 24,
    marginTop: 12,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 13.5,
    color: colors.textPrimary,
  },
  tabsWrapper: {
    marginTop: 12,
  },
  tabsScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: colors.cardPaper,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  tabPillActive: {
    backgroundColor: colors.action,
    borderColor: colors.action,
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  tabTextActive: {
    color: colors.onAction,
  },
  carouselSection: {
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  carouselStage: {
    minHeight: 410,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageShelf: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 112,
    height: 24,
    backgroundColor: colors.woodShelf,
    borderTopWidth: 3,
    borderTopColor: colors.woodHighlight,
    borderBottomWidth: 4,
    borderBottomColor: colors.woodDark,
    shadowColor: '#3B2818',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  stageShelfTrim: {
    position: 'absolute',
    top: 5,
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(255,235,204,0.38)',
  },
  stageShelfShade: {
    position: 'absolute',
    top: -5,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.woodHighlight,
  },
  loaderBox: {
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    color: colors.textSecondary,
    fontSize: 13,
  },
}));
