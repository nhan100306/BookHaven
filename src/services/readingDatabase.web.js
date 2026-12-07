function key(bookId) {
  return `@bookhaven_reading_position:${bookId}`;
}

function read(bookId) {
  return JSON.parse(localStorage.getItem(key(bookId)));
}

function update(bookId, change) {
  localStorage.setItem(key(bookId), JSON.stringify({ ...read(bookId), ...change }));
}

export async function readPosition(bookId) {
  return read(bookId);
}

export async function importPosition(bookId, chapterIndex, bookmarkChapterIndex) {
  if (!read(bookId)) {
    update(bookId, { chapter_index: chapterIndex, bookmark_chapter_index: bookmarkChapterIndex });
  }
}

export async function writeProgress(bookId, chapterIndex, offset) {
  update(bookId, { chapter_index: chapterIndex, scroll_offset: offset });
}

export async function writeBookmark(bookId, chapterIndex, offset) {
  update(bookId, { bookmark_chapter_index: chapterIndex, bookmark_scroll_offset: offset });
}
