export const SECONDS_PER_WORD = 1 / 3;

export function chapterText(book, chapter) {
  return (book.content_kind === 'comic' ? chapter?.caption : chapter?.content) ?? '';
}

export function chapterRecording(chapter) {
  return chapter?.audioSource || chapter?.audio_url || null;
}

export function canNarrateChapter(book, chapter) {
  return Boolean(chapterRecording(chapter) || chapterText(book, chapter).trim());
}

export function canNarrateBook(book) {
  return Boolean(book.chapters?.some((chapter) => canNarrateChapter(book, chapter)));
}

export function narrationLanguage(book) {
  return book.speech_language || 'vi-VN';
}

export function narrationLabel(book) {
  return narrationLanguage(book).startsWith('en') ? 'Tiếng Anh' : 'Tiếng Việt';
}

export function pickNarrationVoice(voices, language) {
  const locale = language.toLowerCase().replace(/_/g, '-');
  const base = locale.split('-')[0];
  const matching = voices.filter((voice) => voice.language?.toLowerCase().split(/[-_]/)[0] === base);
  return matching.find((voice) => voice.language.toLowerCase().replace(/_/g, '-') === locale)
    || matching[0];
}

const VOICE_NAMES = {
  male: /\b(?:male|nam\s*minh|david|mark|guy|ryan|alex|daniel|fred|aaron|tom|oliver|arthur)\b/i,
  female: /\b(?:female|hoai\s*my|linh|zira|jenny|aria|samantha|karen|moira|victoria|tessa|susan)\b/i,
};

export function voicesForNarrationChoice(voices, choice) {
  const names = VOICE_NAMES[choice];
  if (!names) return voices;
  return voices.filter(({ name, gender }) => {
    if (gender) return gender.toLowerCase() === choice;
    const normalized = name?.normalize('NFD').replace(/\p{M}/gu, '').replace(/[-_]/g, ' ');
    return names.test(normalized ?? '');
  });
}

export function prepareNarration(text = '') {
  return { text, offsets: Array.from(text.matchAll(/\S{1,120}/gu), (match) => match.index) };
}

export function narrationChunk({ text, offsets }, firstWord) {
  const start = offsets[firstWord];
  let nextWord = firstWord + 1;
  let sentenceBreak;
  while (nextWord < offsets.length && offsets[nextWord] - start < 230) {
    const end = offsets[nextWord];
    if (end - start >= 95 && /[.!?…][”’"')\]]*\s+$/u.test(text.slice(offsets[nextWord - 1], end))) {
      sentenceBreak = nextWord;
    }
    nextWord += 1;
  }
  if (nextWord < offsets.length && sentenceBreak) nextWord = sentenceBreak;
  return { start, nextWord, passage: text.slice(start, offsets[nextWord] ?? text.length).trimEnd() };
}

export function transcriptLines({ text, offsets }) {
  const lines = [];
  for (let first = 0; first < offsets.length;) {
    let end = first + 1;
    while (end < offsets.length && offsets[end] - offsets[first] < 125) {
      const previous = text.slice(offsets[end - 1], offsets[end]);
      if (previous.includes('\n') || (end - first >= 5 && /[.!?…][”’"')\]]*\s+$/u.test(previous))) break;
      end += 1;
    }
    lines.push({ first, end, start: offsets[first], text: text.slice(offsets[first], offsets[end] ?? text.length).trimEnd() });
    first = end;
  }
  return lines;
}

export function recordingWord(time, duration, wordCount) {
  if (time <= 0 || duration <= 0 || wordCount <= 0) return -1;
  return Math.min(wordCount - 1, Math.floor(time / duration * wordCount));
}

export function audiobookRoute(book, chapterIndex = 0) {
  return { pathname: '/audiobook', params: { bookId: book.id, chapterIndex: String(chapterIndex) } };
}
