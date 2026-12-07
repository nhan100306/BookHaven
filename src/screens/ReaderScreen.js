import React, { useCallback, useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Animated,
  Platform,
  Pressable,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';
import { Image } from 'expo-image';
import { useAccount } from '../services/bookhavenAuth';
import { startReadingHistory } from '../services/readingHistory';
import {
  useAudioPlayer,
  useAudioPlayerStatus,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { preparePlaybackAudioSession } from '../services/playbackAudioSession';
import { Ionicons } from '@expo/vector-icons';
import { useSuspendPersonalMusic } from '../context/PersonalMusicContext';
import useReadingPosition from '../hooks/useReadingPosition';
import { useReaderSettings } from '../stores/useReaderSettings';
import { audiobookRoute, canNarrateChapter, chapterRecording, chapterText } from '../utils/bookNarration';
import { APP_COLORS, DARK_COLORS, READER_THEMES } from '../theme/colors';
import { createThemeStyles, readerAppTheme, useAppTheme } from '../theme/AppTheme';
import ReaderSettingsModal from '../components/ReaderSettingsModal';

const EMPTY_CHAPTERS = [];

export default function ReaderScreen({ book, autoPlayAudio = false, initialChapterIndex, onBack }) {
  const userId = useAccount((state) => state.session?.user.id);
  const { colors: appColors, mode } = useAppTheme();

  const chapters = book.chapters || EMPTY_CHAPTERS;
  const {
    chapterIndex: currentChapterIndex, bookmark, loading: positionLoading, error, goToChapter, saveBookmark,
    getPosition, scrollProps,
  } = useReadingPosition(book, chapters.length, initialChapterIndex);
  const { fontSize, lineHeightMultiplier, themeId } = useReaderSettings((state) => state.settings);
  const settingsReady = useReaderSettings((state) => state.ready);
  const updateSettings = useReaderSettings((state) => state.update);
  const loading = positionLoading || !settingsReady;
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [tocVisible, setTocVisible] = useState(false);
  const isBookmarked = bookmark?.chapterIndex === currentChapterIndex;
  const [ribbonAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(ribbonAnim, {
      toValue: isBookmarked ? 1 : 0,
      friction: 5,
      tension: 90,
      useNativeDriver: true,
    }).start();
  }, [isBookmarked, ribbonAnim]);

  const readerTheme = READER_THEMES[themeId];
  const themeMode = readerTheme ? (themeId === 'night' ? 'dark' : 'light') : mode;
  const colors = readerTheme ? (themeMode === 'dark' ? DARK_COLORS : APP_COLORS) : appColors;
  const styles = themedStyles[themeMode];
  const activeTheme = readerTheme || readerAppTheme(colors);
  const currentChapter = chapters[currentChapterIndex] || null;
  const audioUri = chapterRecording(currentChapter);
  const player = useAudioPlayer(audioUri);
  const playerStatus = useAudioPlayerStatus(player);
  const [audioPlayIntent, setAudioPlayIntent] = useState(null);
  const audioPlayIntentRef = useRef(null);
  const audioCommandRef = useRef(0);
  const suspendMusic = useSuspendPersonalMusic();
  const musicRelease = useRef(null);
  const isPlaying = audioPlayIntent ?? Boolean(playerStatus?.playing);

  const releaseMusic = useCallback(() => {
    musicRelease.current?.();
    musicRelease.current = null;
  }, []);

  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', ({ didJustFinish, error }) => {
      if ((didJustFinish || error) && musicRelease.current) {
        releaseMusic();
      }
    });
    return () => {
      subscription.remove();
      audioCommandRef.current += 1;
      releaseMusic();
    };
  }, [player, releaseMusic]);

  useEffect(() => {
    if (audioPlayIntent !== null && audioPlayIntent === Boolean(playerStatus?.playing)) {
      const timer = setTimeout(() => {
        audioPlayIntentRef.current = null;
        setAudioPlayIntent(null);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [audioPlayIntent, playerStatus?.playing]);

  useEffect(() => {
    const record = startReadingHistory(userId, book.id);
    let elapsed = 0;
    let startedAt = Date.now();
    const save = () => {
      const duration = elapsed + (startedAt === null ? 0 : Date.now() - startedAt);
      record(Math.max(0, Math.floor(duration / 1000))).catch(() => {});
    };
    save();
    const timer = setInterval(save, 30000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') startedAt ??= Date.now();
      else if (startedAt !== null) {
        elapsed += Date.now() - startedAt;
        startedAt = null;
        save();
      }
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
      save();
    };
  }, [book.id, userId]);

  const toggleAudioPlayback = useCallback(async () => {
    if (!audioUri) return;
    const shouldPlay = !(audioPlayIntentRef.current ?? Boolean(playerStatus?.playing));
    audioPlayIntentRef.current = shouldPlay;
    setAudioPlayIntent(shouldPlay);
    const command = ++audioCommandRef.current;
    try {
      Haptics.selectionAsync().catch(() => {});
      if (!shouldPlay) {
        player.pause();
        releaseMusic();
      } else {
        musicRelease.current ??= suspendMusic();
        await preparePlaybackAudioSession();
        if (command !== audioCommandRef.current) return;
        player.play();
      }
    } catch {
      if (command === audioCommandRef.current) {
        audioPlayIntentRef.current = null;
        setAudioPlayIntent(null);
        releaseMusic();
      }
    }
  }, [audioUri, playerStatus?.playing, player, releaseMusic, suspendMusic]);

  const autoplayAttempted = useRef(false);
  useEffect(() => {
    if (!autoPlayAudio || autoplayAttempted.current || !audioUri || !currentChapter) return;
    autoplayAttempted.current = true;
    toggleAudioPlayback();
  }, [autoPlayAudio, audioUri, currentChapter, toggleAudioPlayback]);

  const handleToggleBookmark = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    saveBookmark(isBookmarked ? null : getPosition());
  };

  const ribbonTranslateY = ribbonAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 0],
  });

  const isBookInfoOnly = book.content_kind === 'book_info';
  const isComic = book.content_kind === 'comic';
  const imageOnly = isComic && book.image_only;
  const isSummary = book.content_kind === 'summary';
  const isPageBased = isComic || isSummary;
  const sectionLabel = isPageBased ? 'Trang' : 'Chương';
  const hasNextSection = currentChapterIndex < chapters.length - 1;
  const currentPageEstimate = isBookInfoOnly || isPageBased ? currentChapterIndex + 1 : Math.max(
    1,
    Math.round(
      ((currentChapterIndex + 1) / Math.max(1, chapters.length)) *
        (book.total_pages || 320)
    )
  );
  const progressPercent = isBookInfoOnly
    ? Math.round(((currentChapterIndex + 1) / Math.max(1, chapters.length)) * 100)
    : Math.min(
      100,
      Math.round((currentPageEstimate / (book.total_pages || 320)) * 100)
    );

  const webReadingColumn = Platform.OS === 'web' && styles.webReadingColumn;

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: `${activeTheme.bg}F0` }]}
      edges={['top', 'bottom']}
    >
      {/* HEADER TRANG SÁCH + RUY-BĂNG ĐỎ */}
      <View style={[styles.topHeader, webReadingColumn]}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => {
            if (isPlaying) player.pause();
            onBack?.();
          }}
        >
          <Ionicons name="chevron-back" size={24} color={activeTheme.text} />
        </TouchableOpacity>

        <Text
          style={[styles.bookHeaderTitle, { color: activeTheme.subText }]}
          numberOfLines={1}
        >
          {book.title.toUpperCase()}
        </Text>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleToggleBookmark}
          accessibilityRole="button"
          accessibilityLabel={isBookmarked ? 'Xóa dấu trang' : 'Đánh dấu vị trí đang đọc'}
          accessibilityState={{ selected: isBookmarked, disabled: loading || !currentChapter }}
          disabled={loading || !currentChapter}
          style={styles.ribbonTouch}
        >
          <Animated.View
            style={[
              styles.ribbonBody,
              {
                backgroundColor: isBookmarked ? colors.ribbonRed : '#C98A82',
                transform: [{ translateY: ribbonTranslateY }],
              },
            ]}
          >
            <Ionicons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={14}
              color="#FAF6F0"
            />
            <View
              style={[
                styles.ribbonCutout,
                { borderBottomColor: activeTheme.bg },
              ]}
            />
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* NỘI DUNG VĂN BẢN ĐỌC SÁCH */}
      {error && <Text accessibilityLiveRegion="polite" style={styles.storageError}>{error}</Text>}
      {loading ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={colors.accentAmber} />
        </View>
      ) : !currentChapter ? (
        <View style={styles.centerLoader}>
          <Text style={{ color: activeTheme.text }}>Nội dung sách này chưa có trên thiết bị.</Text>
        </View>
      ) : (
        <ScrollView
          key={currentChapterIndex}
          {...scrollProps}
          style={styles.scrollArea}
          contentContainerStyle={[styles.scrollContent, webReadingColumn]}
          showsVerticalScrollIndicator={false}
        >
          {!imageOnly && (
            <>
              <Text style={styles.partLabel}>
                {currentChapter?.part_label || 'PHẦN MỘT'}
              </Text>
              <Text style={[styles.chapterTitle, { color: activeTheme.text }]}>
                {currentChapter?.title}
              </Text>
              <View style={styles.chapterDivider} />
            </>
          )}

          {isComic && currentChapter?.comicImage && (
            <Image
              source={currentChapter.comicImage}
              style={[styles.comicImage, imageOnly && { maxWidth: 720, aspectRatio: currentChapter.comicAspectRatio }]}
              contentFit="contain"
              alt={currentChapter.title}
            />
          )}

          {!imageOnly && <Text
            style={[
              styles.bodyText,
              {
                color: activeTheme.text,
                fontSize: fontSize,
                lineHeight: fontSize * lineHeightMultiplier,
              },
            ]}
          >
            {chapterText(book, currentChapter)}
          </Text>}

          {isSummary && currentChapterIndex === 0 && (
            <Link href={book.cover_source} style={[styles.contentNote, { color: activeTheme.subText }]}>
              Xem ấn bản gốc trên Open Library
            </Link>
          )}

          {!isPageBased && hasNextSection && (
            <TouchableOpacity
              style={[styles.nextChapterBtn, { backgroundColor: activeTheme.cardBg }]}
              onPress={() => goToChapter(currentChapterIndex + 1)}
            >
              <Text style={[styles.nextChapterText, { color: activeTheme.text }]}>
                Sang chương tiếp theo
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.accentAmber} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* KHU VỰC ĐIỀU KHIỂN ĐÁY & MINI AUDIO PLAYER */}
      <View style={[styles.bottomDock, webReadingColumn, { backgroundColor: activeTheme.bg }]}>
        <View style={styles.progressInfoRow}>
          <Text style={[styles.progressText, { color: activeTheme.subText }]}>
            {isBookInfoOnly
              ? `Mục ${currentPageEstimate} / ${Math.max(1, chapters.length)}`
              : `${isPageBased ? 'Trang ' : ''}${currentPageEstimate} / ${book.total_pages || 320}`}
          </Text>
          <Text style={[styles.progressText, { color: activeTheme.subText }]}>
            {isBookInfoOnly ? 'Giới thiệu sách' : `${progressPercent}%`}
            {!isPageBased && !isBookInfoOnly && ` • ${sectionLabel} ${currentChapterIndex + 1} / ${Math.max(1, chapters.length)}`}
          </Text>
        </View>

        <View style={[styles.progressTrack, { backgroundColor: activeTheme.cardBg }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${progressPercent}%` },
            ]}
          />
        </View>

        {audioUri && <View style={[styles.miniPlayerCard, { backgroundColor: activeTheme.cardBg }]}>
          <View style={styles.audioIconCircle}>
            <Ionicons name="headset" size={18} color={colors.accentAmber} />
          </View>

          <View style={styles.miniPlayerInfo}>
            <Text
              style={[styles.miniPlayerTitle, { color: activeTheme.text }]}
              numberOfLines={1}
            >
              {book.title} - Chương {currentChapter?.chapter_number || 1}
            </Text>
            <Text style={[styles.miniPlayerSub, { color: activeTheme.subText }]}>
              {isPlaying ? 'Sách nói • Đang phát' : 'Sách nói • Chạm để nghe'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.miniPlayBtn}
            onPress={toggleAudioPlayback}
          >
            <Ionicons
              name={isPlaying ? 'pause' : 'play'}
              size={20}
              color={colors.accentBrown}
            />
          </TouchableOpacity>
        </View>}

        {isPageBased && (
          <View style={styles.comicNavigation}>
            <TouchableOpacity
              accessibilityRole="button"
              disabled={loading || currentChapterIndex === 0}
              style={[
                styles.comicPageButton,
                { backgroundColor: activeTheme.cardBg },
                currentChapterIndex === 0 && styles.comicPageButtonDisabled,
              ]}
              onPress={() => goToChapter(currentChapterIndex - 1)}
            >
              <Ionicons name="chevron-back" size={16} color={activeTheme.subText} />
              <Text style={{ color: activeTheme.subText }}>Trang trước</Text>
            </TouchableOpacity>
            {hasNextSection && !loading ? (
              <TouchableOpacity
                accessibilityRole="button"
                style={[styles.comicPageButton, { backgroundColor: colors.action }]}
                onPress={() => goToChapter(currentChapterIndex + 1)}
              >
                <Text style={{ color: colors.onAction }}>Trang sau</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.onAction} />
              </TouchableOpacity>
            ) : (
              <Text style={{ color: activeTheme.subText }}>{loading ? '' : isSummary ? 'Hết bản tóm tắt' : 'Hết truyện'}</Text>
            )}
          </View>
        )}

        <View style={styles.toolbarRow}>
          <TouchableOpacity
            style={styles.toolItem}
            onPress={() => setTocVisible(true)}
          >
            <Ionicons name="list-outline" size={20} color={activeTheme.subText} />
            <Text style={[styles.toolText, { color: activeTheme.subText }]}>
              Mục lục
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.toolItem}
            onPress={() => setSettingsVisible(true)}
            disabled={loading}
          >
            <Text style={[styles.aaIcon, { color: colors.accentAmber }]}>
              Aa
            </Text>
          </TouchableOpacity>

          {!imageOnly && <TouchableOpacity
            style={styles.toolItem}
            onPress={() => {
              if (audioUri) {
                audioCommandRef.current += 1;
                audioPlayIntentRef.current = null;
                setAudioPlayIntent(null);
                player.pause();
                releaseMusic();
              }
              router.push(audiobookRoute(book, currentChapterIndex));
            }}
            accessibilityRole="button"
            accessibilityLabel="Nghe"
            disabled={loading || !canNarrateChapter(book, currentChapter)}
          >
            <Ionicons
              name={isPlaying ? 'volume-high' : 'headset-outline'}
              size={20}
              color={isPlaying ? colors.accentAmber : activeTheme.subText}
            />
            <Text
              style={[
                styles.toolText,
                { color: isPlaying ? colors.accentAmber : activeTheme.subText },
              ]}
            >
              Nghe
            </Text>
          </TouchableOpacity>}
        </View>
      </View>

      <ReaderSettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        fontSize={fontSize}
        onChangeFontSize={(value) => updateSettings({ fontSize: value })}
        lineHeightMultiplier={lineHeightMultiplier}
        onChangeLineHeight={(value) => updateSettings({ lineHeightMultiplier: value })}
        themeId={themeId}
        onChangeTheme={(value) => updateSettings({ themeId: value })}
      />

      <Modal
        visible={tocVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setTocVisible(false)}
      >
        <View style={styles.tocBackdrop}>
          <Pressable
            accessible={false}
            focusable={false}
            style={StyleSheet.absoluteFill}
            onPress={() => setTocVisible(false)}
          />
          <View style={styles.tocBox}>
            <View style={styles.tocHeaderRow}>
              <Text style={styles.tocHeader}>Mục lục • {book.title}</Text>
              <TouchableOpacity
                style={styles.tocClose}
                accessibilityRole="button"
                accessibilityLabel="Đóng mục lục"
                onPress={() => setTocVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {bookmark && (
              <TouchableOpacity
                style={styles.tocItem}
                accessibilityRole="button"
                onPress={() => {
                  goToChapter(bookmark.chapterIndex, bookmark.offset, bookmark.ratio);
                  setTocVisible(false);
                }}
              >
                <Ionicons name="bookmark" size={16} color={colors.ribbonRed} />
                <Text style={styles.tocChapterTitle}>Đến dấu trang · {sectionLabel} {bookmark.chapterIndex + 1}</Text>
              </TouchableOpacity>
            )}
            <ScrollView style={styles.tocList}>
              {chapters.map((ch, idx) => {
                const active = idx === currentChapterIndex;
                return (
                  <TouchableOpacity
                    key={ch.id}
                    style={[styles.tocItem, active && styles.tocItemActive]}
                    onPress={() => {
                      goToChapter(idx);
                      setTocVisible(false);
                    }}
                  >
                    <Text style={styles.tocChapterNum}>
                      {sectionLabel} {ch.chapter_number}
                    </Text>
                    <Text style={styles.tocChapterTitle}>{ch.title}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  comicImage: {
    width: '100%',
    maxWidth: 560,
    aspectRatio: 1,
    alignSelf: 'center',
    marginBottom: 14,
    borderRadius: 8,
    backgroundColor: colors.cardInset,
  },
  comicNavigation: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  comicPageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  comicPageButtonDisabled: { opacity: 0.55 },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 824,
    alignSelf: 'center',
  },
  webReadingColumn: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
  },
  backBtn: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  bookHeaderTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginLeft: 4,
  },
  ribbonTouch: {
    paddingHorizontal: 6,
  },
  ribbonBody: {
    width: 30,
    height: 52,
    alignItems: 'center',
    paddingTop: 10,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  ribbonCutout: {
    position: 'absolute',
    bottom: 0,
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  centerLoader: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  storageError: { color: colors.ribbonRed, textAlign: 'center', padding: 8 },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 32,
  },
  contentNote: {
    color: colors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 14,
  },
  partLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: colors.accentAmber,
  },
  chapterTitle: {
    fontSize: 26,
    fontWeight: '700',
    marginTop: 6,
    lineHeight: 34,
  },
  chapterDivider: {
    width: 36,
    height: 2,
    backgroundColor: colors.borderSoft,
    marginVertical: 18,
  },
  bodyText: {
    fontWeight: '400',
    letterSpacing: 0.2,
  },
  nextChapterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 28,
    paddingVertical: 13,
    borderRadius: 14,
  },
  nextChapterText: {
    fontSize: 14,
    fontWeight: '700',
  },
  bottomDock: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(164, 150, 137, 0.18)',
  },
  progressInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '600',
  },
  progressTrack: {
    height: 3.5,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.accentAmber,
    borderRadius: 2,
  },
  miniPlayerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 10,
  },
  audioIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(200, 109, 45, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPlayerInfo: {
    flex: 1,
  },
  miniPlayerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  miniPlayerSub: {
    fontSize: 11,
    marginTop: 2,
  },
  miniPlayBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  toolText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  aaIcon: {
    fontSize: 20,
    fontWeight: '800',
  },
  tocBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  tocBox: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    backgroundColor: colors.cardPaper,
    borderRadius: 20,
    padding: 20,
  },
  tocHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  tocHeader: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  tocClose: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tocList: {
    flexGrow: 0,
    flexShrink: 1,
  },
  tocItem: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
  },
  tocItemActive: {
    backgroundColor: colors.cardInset,
  },
  tocChapterNum: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.accentAmber,
  },
  tocChapterTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.textPrimary,
    marginTop: 2,
  },
}));
