import { openDatabaseAsync } from 'expo-sqlite';

let databasePromise;

function getDatabase() {
  databasePromise ??= (async () => {
    const db = await openDatabaseAsync('bookhaven.db');
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS reading_positions (
        book_id TEXT PRIMARY KEY NOT NULL,
        chapter_index INTEGER,
        scroll_offset REAL NOT NULL DEFAULT 0,
        bookmark_chapter_index INTEGER,
        bookmark_scroll_offset REAL NOT NULL DEFAULT 0
      );
    `);
    return db;
  })().catch((error) => {
    databasePromise = undefined;
    throw error;
  });
  return databasePromise;
}

export async function readPosition(bookId) {
  const db = await getDatabase();
  return db.getFirstAsync('SELECT * FROM reading_positions WHERE book_id = ?', bookId);
}

export async function importPosition(bookId, chapterIndex, bookmarkChapterIndex) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT OR IGNORE INTO reading_positions (book_id, chapter_index, bookmark_chapter_index)
    VALUES (?, ?, ?)
  `, bookId, chapterIndex, bookmarkChapterIndex);
}

export async function writeProgress(bookId, chapterIndex, offset) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO reading_positions (book_id, chapter_index, scroll_offset) VALUES (?, ?, ?)
    ON CONFLICT(book_id) DO UPDATE SET chapter_index = excluded.chapter_index,
      scroll_offset = excluded.scroll_offset
  `, bookId, chapterIndex, offset);
}

export async function writeBookmark(bookId, chapterIndex, offset) {
  const db = await getDatabase();
  await db.runAsync(`
    INSERT INTO reading_positions (book_id, bookmark_chapter_index, bookmark_scroll_offset)
    VALUES (?, ?, ?)
    ON CONFLICT(book_id) DO UPDATE SET bookmark_chapter_index = excluded.bookmark_chapter_index,
      bookmark_scroll_offset = excluded.bookmark_scroll_offset
  `, bookId, chapterIndex, offset);
}
