import React from 'react';
import { Image } from 'react-native';
import { useSavedBookCovers } from '../services/iosBookCovers';

export default function BookCoverImage({ book, style, resizeMode = 'cover' }) {
  const savedUri = useSavedBookCovers((covers) => covers[book.id]);
  if (!book.cover_image) return null;

  return (
    <Image
      source={savedUri ? { uri: savedUri } : book.cover_image}
      style={style}
      resizeMode={resizeMode}
      accessibilityLabel={`Bìa sách ${book.title || ''}`}
    />
  );
}
