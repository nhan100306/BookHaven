import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import ReaderScreen from '../screens/ReaderScreen';
import sampleBooks from '../data/sampleBooks';

export default function ReaderRoute() {
  const params = useLocalSearchParams();
  const bookId = String(params.bookId || '');
  const normalizedTitle = String(params.title || '')
    .trim()
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
  const sample = sampleBooks.find((item) => item.id === bookId || item.title
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd') === normalizedTitle);
  const book = sample ? { ...sample, id: bookId || sample.id } : {
    id: bookId,
    title: String(params.title || 'Sách đang đọc'),
    author: String(params.author || ''),
    category: String(params.category || ''),
    description: String(params.description || ''),
    total_pages: Number(params.totalPages || 320),
  };

  return (
    <ReaderScreen
      key={`${book.id}:${params.chapterIndex ?? ''}`}
      book={book}
      autoPlayAudio={params.autoPlayAudio === 'true'}
      initialChapterIndex={Number(params.chapterIndex)}
      onBack={() => router.back()}
    />
  );
}
