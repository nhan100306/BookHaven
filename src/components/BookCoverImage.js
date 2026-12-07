import React, { useState } from 'react';
import { Image } from 'react-native';

export default function BookCoverImage({ book, style, resizeMode = 'cover' }) {
  const [remoteFailed, setRemoteFailed] = useState(false);
  const source = book.cover_url && !remoteFailed
    ? { uri: book.cover_url }
    : book.cover_image;

  if (!source) return null;

  return (
    <Image
      source={source}
      style={style}
      resizeMode={resizeMode}
      onError={() => setRemoteFailed(true)}
      accessibilityLabel={`Bìa sách ${book.title || ''}`}
    />
  );
}
