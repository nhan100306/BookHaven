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

export function prepareNarration(text = '', style) {
  const offsets = Array.from(text.matchAll(/\S{1,120}/gu), (match) => match.index);
  if (style !== 'verse') return { text, offsets, style };

  const lineEnds = new Map();
  let linesInPair = 0;
  for (let word = 1; word < offsets.length; word += 1) {
    const gap = text.slice(offsets[word - 1], offsets[word]);
    if (!/\r?\n/u.test(gap)) continue;
    linesInPair += 1;
    // The poetry files already use a blank line as the regular line separator.
    const stanzaEnd = /\n(?:[^\S\n]*\n){2}/u.test(gap);
    const pairEnd = linesInPair === 2 || stanzaEnd;
    lineEnds.set(word, stanzaEnd ? 'stanza' : pairEnd ? 'pair' : 'line');
    if (pairEnd) linesInPair = 0;
  }
  return { text, offsets, style, lineEnds };
}

export function narrationChunk({ text, offsets, style, lineEnds }, firstWord) {
  const start = offsets[firstWord];
  let nextWord = firstWord + 1;
  let sentenceBreak;
  let phraseBreak;
  while (nextWord < offsets.length && offsets[nextWord] - start < 230) {
    const end = offsets[nextWord];
    const ending = text.slice(offsets[nextWord - 1], end);
    if (style === 'prose' && end - start >= 100 && /[,;:][”’"')\]]*\s+$/u.test(ending)) {
      phraseBreak = nextWord;
    }
    if (lineEnds?.has(nextWord) || (style === 'prose' && (
      /(?:[!?…。]|\.{2,})[”’"')\]]*\s+$/u.test(ending)
      || /\p{L}{2,}\.[”’"')\]]*\s+$/u.test(ending)
      || /\n[^\S\n]*\n/u.test(ending)
    ))) break;
    if (!style && end - start >= 95 && /[.!?…][”’"')\]]*\s+$/u.test(ending)) {
      sentenceBreak = nextWord;
    }
    nextWord += 1;
  }
  if (nextWord < offsets.length && offsets[nextWord] - start >= 230) {
    nextWord = phraseBreak ?? sentenceBreak ?? nextWord;
  }
  const gap = text.slice(offsets[nextWord - 1], offsets[nextWord] ?? text.length);
  const passage = text.slice(start, offsets[nextWord] ?? text.length).trimEnd();
  const prosody = style ? narrationProsody(passage, style, lineEnds?.get(nextWord), /\n[^\S\n]*\n/u.test(gap)) : undefined;
  return { start, nextWord, passage, prosody };
}

function narrationProsody(passage, style, lineEnd, paragraphEnd) {
  const ending = passage.replace(/[”’"')\]]+$/u, '');
  const question = ending.endsWith('?');
  const exclamation = ending.endsWith('!');
  const trailing = /(?:…|\.{2,})$/u.test(ending);
  const sentenceEnd = /[.!?…]$/u.test(ending);
  const dialogue = /^[“"«—–-]/u.test(passage);
  const verse = style === 'verse';
  const pitch = question ? 1.055 : exclamation ? 1.045 : trailing ? 0.975
    : lineEnd === 'line' ? 1.025 : verse ? 0.985 : dialogue ? 1.025 : 1;
  const pace = verse ? (lineEnd === 'line' ? 0.97 : 0.91)
    : trailing ? 0.89 : exclamation ? 1.04 : question ? 0.96 : 1;
  const versePause = { line: 130, pair: 315, stanza: 440 };
  const pauseMs = versePause[lineEnd] ?? (paragraphEnd ? 390 : trailing ? 320 : sentenceEnd ? 180 : /[,;:]$/u.test(ending) ? 90 : 32);
  return { pitch, pace, pauseMs };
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
