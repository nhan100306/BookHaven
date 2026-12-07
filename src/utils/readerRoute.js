export function readerRoute(book, autoPlayAudio = false, chapterIndex) {
  return {
    pathname: '/reader',
    params: {
      bookId: String(book.id),
      title: String(book.title || ''),
      author: String(book.author || ''),
      category: String(book.category || ''),
      description: String(book.description || ''),
      totalPages: String(book.total_pages || 320),
      autoPlayAudio: String(autoPlayAudio),
      ...(Number.isInteger(chapterIndex) && { chapterIndex: String(chapterIndex) }),
    },
  };
}
