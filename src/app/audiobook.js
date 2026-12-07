import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import AudiobookScreen from '../screens/AudiobookScreen';
import sampleBooks from '../data/sampleBooks';
import { canNarrateBook } from '../utils/bookNarration';

export default function AudiobookRoute() {
  const { bookId, chapterIndex } = useLocalSearchParams();
  const book = sampleBooks.find((item) => item.id === bookId && canNarrateBook(item));

  if (!book) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <Text>Chưa có nội dung để nghe cho sách này.</Text>
        <Text accessibilityRole="link" onPress={() => router.replace('/audio')}>Về Sách nói</Text>
      </View>
    );
  }

  return <AudiobookScreen key={`${book.id}:${chapterIndex ?? ''}`} book={book} initialChapterIndex={Number(chapterIndex)} />;
}
