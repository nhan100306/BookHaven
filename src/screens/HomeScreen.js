import React, { useCallback, useState, useMemo } from 'react';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import useAccountStorage from '../hooks/useAccountStorage';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import ThemeToggle from '../components/ThemeToggle';
import BookSpineCarousel from '../components/BookSpineCarousel';
import sampleBooks, { bookCategories } from '../data/sampleBooks';
import { readerRoute } from '../utils/readerRoute';
import { audiobookRoute } from '../utils/bookNarration';
import { accountDisplayName, useAccount } from '../services/bookhavenAuth';

const FAVORITES_KEY = '@bookhaven_favorites';
const LAST_READ_KEY = '@bookhaven_last_read';

export default function HomeScreen() {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const wideHeader = width >= 720 && fontScale <= 1.3;
  const user = useAccount((state) => state.session?.user);
  const accountName = accountDisplayName(user);
  const storage = useAccountStorage();
  const [books] = useState(sampleBooks);
  const [loading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoriteIds, setFavoriteIds] = useState([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [lastReadBook, setLastReadBook] = useState(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    storage.multiGet([FAVORITES_KEY, LAST_READ_KEY]).then(([favorites, lastRead]) => {
      if (!active) return;
      setFavoriteIds(favorites[1] ? JSON.parse(favorites[1]) : []);
      setLastReadBook(lastRead[1] ? JSON.parse(lastRead[1]) : null);
    }).catch(() => {});
    return () => { active = false; };
  }, [storage]));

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
    setLastReadBook({ id: book.id, title: book.title });
    router.push(readerRoute(book));
  };

  const toggleFavorite = (book) => {
    const nextIds = favoriteIds.includes(book.id)
      ? favoriteIds.filter((id) => id !== book.id)
      : [...favoriteIds, book.id];
    setFavoriteIds(nextIds);
    storage.setItem(FAVORITES_KEY, JSON.stringify(nextIds)).catch(() => {});
  };

  const resumeBook = books.find((book) => book.id === lastReadBook?.id);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {/* Header thương hiệu BookHaven */}
        <View style={styles.header}>
          <View pointerEvents="box-none" style={[styles.headerControls, wideHeader && styles.headerControlsWide]}>
            <Link href="/account" asChild>
              <TouchableOpacity
                accessibilityLabel={user ? `Tài khoản của ${accountName}` : 'Tài khoản'}
                activeOpacity={0.8}
                style={styles.accountButton}
              >
                <Ionicons name={user ? 'person-circle' : 'person-circle-outline'} size={21} color={colors.accentBrown} />
                <Text numberOfLines={1} style={styles.accountButtonText}>{accountName}</Text>
              </TouchableOpacity>
            </Link>
            <ThemeToggle />
          </View>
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
  headerControls: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 6,
  },
  headerControlsWide: { position: 'absolute', top: 10, left: 16, right: 16, zIndex: 1 },
  accountButton: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    maxWidth: 175,
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: colors.accentBrown,
    backgroundColor: colors.cardPaper,
  },
  accountButtonText: { flexShrink: 1, color: colors.accentBrown, fontSize: 13, fontWeight: '700' },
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
