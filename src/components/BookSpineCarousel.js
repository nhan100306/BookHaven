import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Platform,
  TouchableOpacity,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import { canNarrateBook } from '../utils/bookNarration';
import BookCoverImage from './BookCoverImage';

/* eslint-disable react-hooks/immutability -- Reanimated SharedValues are written in worklets. */

const isWeb = Platform.OS === 'web';

// Kích thước chuẩn để hiệu ứng bung bìa 3D mượt mà trên mọi màn hình
const SLOT_WIDTH = 62;
const SPINE_WIDTH = 52;
const COVER_WIDTH = 174;
const BOOK_HEIGHT = 252;
const EXTRA_OFFSET = (COVER_WIDTH - SPINE_WIDTH) / 2;

const BookItem = ({ styles, item, index, scrollX, onSelectCenter, onScrollToIndex }) => {
  const containerStyle = useAnimatedStyle(() => {
    const distance = (index * SLOT_WIDTH - scrollX.value) / SLOT_WIDTH;

    // Đẩy nhẹ các gáy sách hai bên dạt ra nhường chỗ cho cuốn ở giữa bung bìa
    const translateX = interpolate(
      distance,
      [-2, -1, 0, 1, 2],
      [-EXTRA_OFFSET, -EXTRA_OFFSET, 0, EXTRA_OFFSET, EXTRA_OFFSET],
      Extrapolation.CLAMP
    );

    const translateY = interpolate(
      Math.abs(distance),
      [0, 1],
      [-10, 4],
      Extrapolation.CLAMP
    );

    const zIndex = Math.round(
      interpolate(Math.abs(distance), [0, 1, 2], [20, 10, 1], Extrapolation.CLAMP)
    );

    return {
      transform: [{ translateX }, { translateY }],
      zIndex,
    };
  });

  // Hiệu ứng gáy sách thu nhỏ khi cuốn sách xoay ra trước
  const spineStyle = useAnimatedStyle(() => {
    const distance = (index * SLOT_WIDTH - scrollX.value) / SLOT_WIDTH;
    const opacity = interpolate(
      Math.abs(distance),
      [0, 0.45, 0.85],
      [0, 0.4, 1],
      Extrapolation.CLAMP
    );
    const scaleX = interpolate(
      Math.abs(distance),
      [0, 0.8],
      [0.4, 1],
      Extrapolation.CLAMP
    );

    return {
      opacity,
      transform: [{ scaleX }],
    };
  });

  // Hiệu ứng bìa trước xoay 3D & phóng to khi tiến vào tâm
  const coverStyle = useAnimatedStyle(() => {
    const distance = (index * SLOT_WIDTH - scrollX.value) / SLOT_WIDTH;
    const opacity = interpolate(
      Math.abs(distance),
      [0, 0.45, 0.85],
      [1, 0.5, 0],
      Extrapolation.CLAMP
    );
    const scale = interpolate(
      Math.abs(distance),
      [0, 0.85],
      [1, 0.36],
      Extrapolation.CLAMP
    );
    const rotateY = interpolate(
      distance,
      [-1, 0, 1],
      ['28deg', '-6deg', '-28deg'],
      Extrapolation.CLAMP
    );

    return {
      opacity,
      transform: [
        { perspective: 900 },
        { rotateY },
        { scale },
      ],
    };
  });

  const handlePress = () => {
    const currentCenter = Math.round(scrollX.value / SLOT_WIDTH);
    if (currentCenter === index) {
      onSelectCenter(item);
    } else {
      onScrollToIndex(index);
    }
  };

  return (
    <Animated.View style={[styles.slotContainer, containerStyle]}>
      <TouchableOpacity
        activeOpacity={0.95}
        onPress={handlePress}
        style={styles.touchArea}
      >
        {/* 1. GIAO DIỆN GÁY SÁCH (KHI NẰM HAI BÊN) */}
        <Animated.View
          style={[
            styles.spineCard,
            { backgroundColor: item.spine_color || '#2A3F38' },
            spineStyle,
          ]}
        >
          {/* Gáy bọc da với nẹp sáng và họa tiết dập nổi */}
          <View style={styles.spineRidge} />
          <View style={styles.spineTopBand}><View style={styles.spineBandLine} /></View>
          <View style={styles.spineGlow} />
          <View style={styles.spineSeal}><View style={styles.spineSealCenter} /></View>
          <View style={styles.spineTitleWrapper}>
            <Text style={styles.spineTitleText} numberOfLines={1}>
              {item.title}
            </Text>
          </View>
          <View style={styles.spineFootSeal}><View style={styles.spineSealCenter} /></View>
          <View style={styles.spineBottomBand}><View style={styles.spineBandLine} /></View>
        </Animated.View>

        {/* 2. GIAO DIỆN BÌA TRƯỚC 3D (KHI LƯỚT VÀO CHÍNH GIỮA) */}
        <Animated.View
          style={[
            styles.coverCard,
            { backgroundColor: item.cover_color || '#234B40' },
            coverStyle,
          ]}
        >
          <BookCoverImage
            book={item}
            style={styles.coverArtwork}
            resizeMode={item.content_kind === 'summary' || ['full-chinh-phu-ngam', 'book-con-chim-xanh-biec-bay-ve'].includes(item.id) ? 'contain' : 'cover'}
          />
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
};

export default function BookSpineCarousel({ books, onOpenBook, favoriteIds = [], onToggleFavorite }) {
  const { colors, mode: themeMode } = useAppTheme();
  const styles = themedStyles[themeMode];
  const flatListRef = useRef(null);
  const scrollX = useSharedValue(0);
  const lastHapticIndex = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const hasBooks = Boolean(books?.length);

  // Reset vị trí về cuốn đầu tiên khi đổi thể loại hoặc tìm kiếm
  useEffect(() => {
    lastHapticIndex.current = 0;
    scrollX.value = 0;
    flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [books, scrollX]);

  useEffect(() => {
    if (!isWeb || !hasBooks) return;

    const scroller = flatListRef.current?.getScrollableNode();
    if (!scroller) return;

    const listeners = new AbortController();
    const { signal } = listeners;
    let pointerStart;
    let dragging = false;

    scroller.addEventListener('pointerdown', (event) => {
      dragging = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;

      pointerStart = { id: event.pointerId, x: event.clientX, offset: scroller.scrollLeft };
    }, { signal });

    scroller.addEventListener('pointermove', (event) => {
      if (pointerStart?.id !== event.pointerId) return;

      const distance = pointerStart.x - event.clientX;
      if (!dragging) {
        if (Math.abs(distance) < 6) return;
        dragging = true;
        scroller.setPointerCapture(event.pointerId);
      }
      scroller.scrollLeft = pointerStart.offset + distance;
    }, { signal });

    const endDrag = (event) => {
      if (pointerStart?.id !== event.pointerId) return;

      pointerStart = undefined;
      if (dragging) {
        const offset = Math.round(scroller.scrollLeft / SLOT_WIDTH) * SLOT_WIDTH;
        flatListRef.current?.scrollToOffset({ offset, animated: true });
      }
    };
    scroller.addEventListener('pointerup', endDrag, { signal });
    scroller.addEventListener('pointercancel', endDrag, { signal });
    scroller.addEventListener('pointerleave', endDrag, { signal });

    scroller.addEventListener('click', (event) => {
      if (!dragging || event.detail === 0) return;

      event.preventDefault();
      event.stopPropagation();
    }, { capture: true, signal });

    scroller.addEventListener('wheel', (event) => {
      // Trackpad gestures, Shift+wheel and zoom use the browser's default behavior.
      if (event.deltaX || !event.deltaY || event.shiftKey || event.ctrlKey || !event.cancelable) return;

      const maxOffset = scroller.scrollWidth - scroller.clientWidth;
      const previousOffset = scroller.scrollLeft;
      if ((event.deltaY < 0 && previousOffset <= 0) ||
          (event.deltaY > 0 && previousOffset >= maxOffset - 1)) return;

      const step = event.deltaMode === 1 ? SLOT_WIDTH : event.deltaMode === 2 ? scroller.clientWidth : 1;
      scroller.scrollLeft = previousOffset + event.deltaY * step;
      event.preventDefault();
    }, { passive: false, signal });

    return () => listeners.abort();
  }, [hasBooks]);

  const handleIndexChange = (newIndex) => {
    if (newIndex >= 0 && newIndex < books.length && newIndex !== lastHapticIndex.current) {
      lastHapticIndex.current = newIndex;
      setActiveIndex(newIndex);
      if (!isWeb) Haptics.selectionAsync();
    }
  };

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
      const currentIdx = Math.round(event.contentOffset.x / SLOT_WIDTH);
      runOnJS(handleIndexChange)(currentIdx);
    },
  });

  const scrollToIndex = (index) => {
    flatListRef.current?.scrollToOffset({
      offset: index * SLOT_WIDTH,
      animated: true,
    });
  };

  if (!hasBooks) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>Không tìm thấy cuốn sách phù hợp</Text>
      </View>
    );
  }

  const activeBook = books[activeIndex] || books[0];
  const sidePadding = Math.max(0, (viewportWidth - SLOT_WIDTH) / 2);

  return (
    <View style={styles.wrapper} onLayout={(event) => setViewportWidth(event.nativeEvent.layout.width)}>
      {/* Dải gáy sách lướt ngang 3D */}
      <Animated.FlatList
        ref={flatListRef}
        style={[styles.bookList, isWeb && styles.webBookList]}
        data={books}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={SLOT_WIDTH}
        decelerationRate="fast"
        bounces={true}
        contentContainerStyle={{
          paddingHorizontal: sidePadding,
          alignItems: 'center',
          paddingTop: 18,
          paddingBottom: 14,
        }}
        onScroll={scrollHandler}
        scrollEventThrottle={16}
        renderItem={({ item, index }) => (
          <BookItem
            styles={styles}
            item={item}
            index={index}
            scrollX={scrollX}
            onSelectCenter={onOpenBook}
            onScrollToIndex={scrollToIndex}
          />
        )}
      />

      {/* Thông tin cuốn sách đang được chọn ở chính giữa (giống bên dưới bìa sách trong ảnh) */}
      {activeBook && (
        <View style={styles.activeInfoContainer}>
          <Text style={styles.activeTitle}>{activeBook.title}</Text>
          <Text style={styles.activeMeta}>
            {activeBook.author} • {activeBook.category} • {activeBook.content_kind === 'summary' ? 'Tóm tắt · ' : ''}{activeBook.total_pages} trang
          </Text>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.readNowBtn}
              activeOpacity={0.85}
              onPress={() => onOpenBook(activeBook)}
            >
              <Ionicons name="book-outline" size={18} color={colors.onAction} />
              <Text style={styles.readNowText}>Đọc sách ngay</Text>
            </TouchableOpacity>

            {canNarrateBook(activeBook) && (
              <TouchableOpacity
                style={styles.listenAiBtn}
                activeOpacity={0.85}
                onPress={() => onOpenBook(activeBook, true)}
              >
                <Ionicons name="headset-outline" size={18} color={colors.accentBrown} />
                <Text style={styles.listenAiText}>Nghe</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.favoriteButton}
              activeOpacity={0.8}
              onPress={() => onToggleFavorite?.(activeBook)}
              accessibilityLabel={favoriteIds.includes(activeBook.id) ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
            >
              <Ionicons
                name={favoriteIds.includes(activeBook.id) ? 'heart' : 'heart-outline'}
                size={20}
                color={colors.ribbonRed}
              />
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  wrapper: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  bookList: {
    alignSelf: 'stretch',
  },
  webBookList: {
    cursor: 'grab',
    userSelect: 'none',
  },
  slotContainer: {
    width: SLOT_WIDTH,
    height: BOOK_HEIGHT + 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  touchArea: {
    width: COVER_WIDTH,
    height: BOOK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /* --- STYLE GÁY SÁCH --- */
  spineCard: {
    position: 'absolute',
    width: SPINE_WIDTH,
    height: BOOK_HEIGHT - 12,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'rgba(255,235,190,0.48)',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    shadowColor: '#2A1B11',
    shadowOffset: { width: 3, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 8,
    elevation: 7,
    overflow: 'hidden',
  },
  spineRidge: {
    position: 'absolute',
    left: 6,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: 'rgba(20,12,8,0.22)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255,238,197,0.24)',
  },
  spineTopBand: {
    width: '100%',
    height: 13,
    backgroundColor: 'rgba(255,239,194,0.15)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,239,194,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spineBottomBand: {
    width: '100%',
    height: 13,
    backgroundColor: 'rgba(20,12,8,0.16)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,239,194,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spineBandLine: {
    width: '68%',
    height: 1,
    backgroundColor: 'rgba(255,231,177,0.58)',
  },
  spineSeal: {
    position: 'absolute',
    top: 29,
    alignSelf: 'center',
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,231,177,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spineSealCenter: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#F2D99B',
  },
  spineGlow: {
    position: 'absolute',
    left: 2,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  spineTitleWrapper: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: BOOK_HEIGHT - 74,
    height: 25,
    marginLeft: -(BOOK_HEIGHT - 74) / 2,
    marginTop: -12.5,
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '90deg' }],
  },
  spineTitleText: {
    color: '#FFF2D3',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.85,
    textAlign: 'center',
    textShadowColor: 'rgba(24,13,7,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  spineFootSeal: {
    position: 'absolute',
    bottom: 28,
    alignSelf: 'center',
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,231,177,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* --- STYLE BÌA TRƯỚC 3D --- */
  coverCard: {
    position: 'absolute',
    width: COVER_WIDTH,
    height: BOOK_HEIGHT,
    borderRadius: 10,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    shadowColor: '#1D140C',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.34,
    shadowRadius: 16,
    elevation: 14,
    overflow: 'hidden',
  },
  coverArtwork: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },

  /* --- THÔNG TIN SÁCH ĐANG CHỌN BÊN DƯỚI --- */
  activeInfoContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
    marginTop: 6,
  },
  activeTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  activeMeta: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  readNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.action,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 24,
    gap: 7,
    shadowColor: '#3B2516',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  readNowText: {
    color: colors.onAction,
    fontSize: 14,
    fontWeight: '700',
  },
  listenAiBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardPaper,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 24,
    gap: 6,
  },
  listenAiText: {
    color: colors.accentBrown,
    fontSize: 14,
    fontWeight: '700',
  },
  favoriteButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 21,
    backgroundColor: colors.cardPaper,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  emptyBox: {
    height: 260,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
}));
