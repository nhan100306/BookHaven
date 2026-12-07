import AsyncStorage from '@react-native-async-storage/async-storage';
import { importPosition, readPosition } from './readingDatabase';

export { writeBookmark, writeProgress } from './readingDatabase';

export async function loadReadingPosition(bookId) {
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
