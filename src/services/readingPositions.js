import AsyncStorage from '@react-native-async-storage/async-storage';
import { importPosition, readPosition, writeBookmark as saveLocalBookmark, writeProgress as saveLocalProgress } from './readingDatabase';
import { accountKey } from './bookhavenAuth';
import { loadLocalReaderItem, loadReaderItems, saveReaderItem } from './readerSync';

export async function writeProgress(bookId, chapterIndex, offset, userId, ratio) {
  if (userId) await saveReaderItem(userId, 'progress:' + bookId, { chapter_index: chapterIndex, scroll_offset: offset, scroll_ratio: ratio });
  await saveLocalProgress(accountKey(userId, bookId), chapterIndex, offset);
}

export async function writeBookmark(bookId, chapterIndex, offset, userId, ratio) {
  if (userId) await saveReaderItem(userId, 'bookmark:' + bookId, { bookmark_chapter_index: chapterIndex, bookmark_scroll_offset: offset, bookmark_scroll_ratio: ratio });
  await saveLocalBookmark(accountKey(userId, bookId), chapterIndex, offset);
}

export async function loadReadingPosition(bookId, userId) {
  if (userId) {
    const progressKey = 'progress:' + bookId;
    const bookmarkKey = 'bookmark:' + bookId;
    const [local] = await Promise.all([
      readPosition(accountKey(userId, bookId)),
      loadReaderItems(userId, [progressKey, bookmarkKey]),
    ]);
    const [progress, bookmark] = await Promise.all([
      loadLocalReaderItem(userId, progressKey), loadLocalReaderItem(userId, bookmarkKey),
    ]);
    return { ...local, ...progress?.payload, ...bookmark?.payload };
  }
  const position = await readPosition(bookId);
  if (position) return position;

  const [[, progress], [, bookmarks]] = await AsyncStorage.multiGet([
    `@bookhaven_progress:${bookId}`,
    '@bookhaven_bookmarks',
  ]);
  const chapter = parseLegacy(progress)?.chapterIndex;
  const savedChapter = Number.isInteger(chapter) && chapter >= 0 ? chapter : null;
  const savedBookmarks = parseLegacy(bookmarks);
  const bookmarked = Array.isArray(savedBookmarks) && savedBookmarks.includes(bookId);
  if (savedChapter !== null || bookmarked) {
    await importPosition(bookId, savedChapter, bookmarked ? savedChapter ?? 0 : null);
    return readPosition(bookId);
  }
  return null;
}

function parseLegacy(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
