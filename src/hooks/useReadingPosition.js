import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { loadReadingPosition, writeBookmark, writeProgress } from '../services/readingPositions';
import { useAccount } from '../services/bookhavenAuth';
import useAccountStorage from './useAccountStorage';

export default function useReadingPosition(book, chapterCount, initialChapterIndex) {
  const [chapterIndex, setChapterIndex] = useState(0);
  const [bookmark, setBookmark] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const scrollRef = useRef(null);
  const position = useRef({ chapterIndex: 0, offset: 0 });
  const pendingRestore = useRef(null);
  const saveTimer = useRef(null);
  const dirty = useRef(false);
  const bookmarkBusy = useRef(false);
  const layout = useRef({ height: 0, contentHeight: 0 });
  const { id, title } = book;
  const userId = useAccount((state) => state.session?.user.id);
  const storage = useAccountStorage();

  const save = useCallback((reportError = false) => {
    clearTimeout(saveTimer.current);
    if (!dirty.current) return;
    dirty.current = false;
    const saved = position.current;
    writeProgress(id, saved.chapterIndex, saved.offset, userId, saved.ratio).catch(() => {
      if (position.current === saved) dirty.current = true;
      if (reportError) setError('Không lưu được vị trí đọc.');
    });
  }, [id, userId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      let stored;
      try {
        stored = chapterCount ? await loadReadingPosition(id, userId) : null;
      } catch {
        if (active) setError('Không mở được dữ liệu đọc đã lưu.');
      }
      if (!active) return;
      const start = Number.isInteger(initialChapterIndex) ? initialChapterIndex : stored?.chapter_index ?? 0;
      const index = Math.max(0, Math.min(chapterCount - 1, start));
      const offset = index === stored?.chapter_index ? stored.scroll_offset || 0 : 0;
      const ratio = index === stored?.chapter_index ? stored.scroll_ratio : undefined;
      pendingRestore.current = { offset, ratio };
      position.current = { chapterIndex: index, offset, ratio };
      setChapterIndex(index);
      const savedBookmark = stored?.bookmark_chapter_index;
      setBookmark(Number.isInteger(savedBookmark) && savedBookmark >= 0 && savedBookmark < chapterCount
        ? { chapterIndex: savedBookmark, offset: stored.bookmark_scroll_offset || 0, ratio: stored.bookmark_scroll_ratio }
        : null);
      setLoading(false);
      if (chapterCount) {
        storage.setItem('@bookhaven_last_read', JSON.stringify({ id, title })).catch(() => {});
      }
    };
    load();
    return () => { active = false; };
  }, [chapterCount, id, initialChapterIndex, title, userId, storage]);

  useEffect(() => {
    const flush = () => save();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    if (Platform.OS === 'web') globalThis.addEventListener('pagehide', flush);
    return () => {
      subscription.remove();
      if (Platform.OS === 'web') globalThis.removeEventListener('pagehide', flush);
      flush();
    };
  }, [save]);

  function restoreScroll() {
    const { height, contentHeight } = layout.current;
    if (pendingRestore.current === null || !scrollRef.current || !height || !contentHeight) return;
    const { offset: savedOffset, ratio } = pendingRestore.current;
    const maxOffset = Math.max(0, contentHeight - height);
    const offset = Number.isFinite(ratio) ? maxOffset * Math.min(1, Math.max(0, ratio)) : Math.min(savedOffset, maxOffset);
    pendingRestore.current = null;
    position.current.offset = offset;
    scrollRef.current.scrollTo({ y: offset, animated: false });
  }

  function goToChapter(index, offset = 0, ratio) {
    if (loading || index < 0 || index >= chapterCount) return;
    pendingRestore.current = { offset, ratio };
    position.current = { chapterIndex: index, offset, ratio };
    if (index !== chapterIndex) {
      layout.current = { height: 0, contentHeight: 0 };
      setChapterIndex(index);
    } else {
      restoreScroll();
    }
    dirty.current = true;
    save(true);
  }

  async function saveBookmark(next) {
    if (loading || !chapterCount || bookmarkBusy.current) return;
    bookmarkBusy.current = true;
    try {
      await writeBookmark(id, next?.chapterIndex ?? null, next?.offset ?? 0, userId, next?.ratio);
      setBookmark(next);
    } catch {
      setError('Không lưu được dấu trang.');
    } finally {
      bookmarkBusy.current = false;
    }
  }

  return {
    chapterIndex, bookmark, loading, error, goToChapter, saveBookmark,
    getPosition: () => ({ ...position.current }),
    scrollProps: {
      ref: scrollRef,
      scrollEventThrottle: 64,
      onLayout: (event) => {
        layout.current.height = event.nativeEvent.layout.height;
        restoreScroll();
      },
      onContentSizeChange: (_, height) => {
        layout.current.contentHeight = height;
        restoreScroll();
      },
      onScroll: (event) => {
        if (pendingRestore.current !== null || position.current.chapterIndex !== chapterIndex) return;
        const { contentOffset } = event.nativeEvent;
        const offset = Math.max(0, contentOffset.y);
        if (Math.abs(offset - position.current.offset) < 1) return;
        const maxOffset = layout.current.contentHeight - layout.current.height;
        const ratio = maxOffset > 0 ? Math.min(1, offset / maxOffset) : undefined;
        position.current = { chapterIndex, offset, ratio };
        dirty.current = true;
        clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => save(true), 350);
      },
      onMomentumScrollEnd: () => save(true),
    },
  };
}
