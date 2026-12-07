import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import BookCoverImage from './BookCoverImage';
import useReducedMotion from '../hooks/useReducedMotion';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import { transcriptLines } from '../utils/bookNarration';

export default function AudiobookArtwork({ book, sectionId, narration, word, recorded, voiceLabel, onChooseVoice }) {
  const { mode } = useAppTheme();
  const styles = themedStyles[mode];
  const [showTranscript, setShowTranscript] = useState(false);
  const swipe = usePanGesture({
    enabled: narration.offsets.length > 0,
    runOnJS: true,
    activeOffsetX: [-18, 18],
    failOffsetY: [-15, 15],
    maxPointers: 1,
    onDeactivate: ({ canceled, translationX }) => {
      if (!canceled && Math.abs(translationX) >= 40) setShowTranscript(translationX < 0);
    },
  });

  return (
    <View style={styles.artwork}>
      <GestureDetector gesture={swipe} touchAction="pan-y" userSelect="none">
        <View testID="audiobook-artwork" style={styles.stage}>
          {showTranscript ? (
            <Transcript key={sectionId} narration={narration} word={word} styles={styles} />
          ) : (
            <View style={styles.coverFrame}>
              <BookCoverImage book={book} style={styles.cover} resizeMode="contain" />
            </View>
          )}
        </View>
      </GestureDetector>
      {narration.offsets.length > 0 && (
        <View style={styles.controls}>
          <View style={styles.switcher}>
            <PaneButton styles={styles} label="Bìa sách" selected={!showTranscript} onPress={() => setShowTranscript(false)} />
            <PaneButton styles={styles} label="Lời đọc" selected={showTranscript} onPress={() => setShowTranscript(true)} />
            {onChooseVoice && (
              <Pressable accessibilityRole="button" accessibilityLabel={voiceLabel ? `Chọn giọng đọc, ${voiceLabel}` : 'Chọn giọng đọc'}
                onPress={onChooseVoice} style={[styles.paneButton, styles.voiceButton]}>
                <Text style={styles.paneLabel}>{voiceLabel || 'Giọng đọc'} ▾</Text>
              </Pressable>
            )}
          </View>
          {showTranscript && recorded && <Text style={styles.note}>Đồng bộ theo thời lượng bản thu</Text>}
        </View>
      )}
    </View>
  );
}

function PaneButton({ styles, label, selected, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress}
      style={[styles.paneButton, selected && styles.selected]}>
      <Text style={[styles.paneLabel, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

function Transcript({ narration, word, styles }) {
  const lines = useMemo(() => transcriptLines(narration), [narration]);
  const activeIndex = Math.max(0, lines.findIndex((line) => word < line.end));
  const scroll = useRef(null);
  const positions = useRef([]);
  const reducedMotion = useReducedMotion();
  const rememberPosition = useCallback((index, y, isActive) => {
    const previous = positions.current[index];
    positions.current[index] = y;
    if (isActive && previous === undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 36), animated: false });
  }, []);

  useEffect(() => {
    const y = positions.current[activeIndex];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 36), animated: !reducedMotion });
  }, [activeIndex, reducedMotion]);

  return (
    <ScrollView ref={scroll} testID="audiobook-transcript" style={styles.transcript} contentContainerStyle={styles.transcriptContent}
      nestedScrollEnabled showsVerticalScrollIndicator={false}>
      {lines.map((line, index) => {
        const isActive = index === activeIndex;
        const marked = isActive && word >= line.first
          ? (narration.offsets[word + 1] ?? narration.text.length) - line.start : 0;
        return <TranscriptLine key={line.first} line={line} index={index} isActive={isActive} marked={marked} styles={styles}
          onPosition={rememberPosition} />;
      })}
    </ScrollView>
  );
}

const TranscriptLine = memo(function TranscriptLine({ line, index, isActive, marked, styles, onPosition }) {
  return (
    <View onLayout={({ nativeEvent: { layout } }) => onPosition(index, layout.y, isActive)}>
      <Text style={[styles.line, isActive && styles.activeLine]}>
        {marked > 0 && <Text testID="audiobook-highlight" style={styles.highlight}>{line.text.slice(0, marked)}</Text>}
        {line.text.slice(marked)}
      </Text>
    </View>
  );
});

const themedStyles = createThemeStyles((colors) => ({
  artwork: { alignSelf: 'stretch', marginTop: 18, marginBottom: 12 },
  stage: { height: 232, alignItems: 'center', justifyContent: 'center' },
  coverFrame: { width: 172, height: '100%', borderRadius: 7, shadowColor: colors.woodDark, shadowOpacity: 0.23,
    shadowRadius: 9, shadowOffset: { width: 2, height: 6 }, elevation: 4 },
  cover: { width: '100%', height: '100%', borderRadius: 7 },
  controls: { alignItems: 'center', gap: 3, marginTop: 5 },
  switcher: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  paneButton: { justifyContent: 'center', paddingHorizontal: 10, minHeight: 44, borderRadius: 12 },
  voiceButton: { borderWidth: 1, borderColor: colors.borderSoft },
  selected: { backgroundColor: colors.cardInset },
  paneLabel: { color: colors.textSecondary, fontSize: 12 },
  selectedLabel: { color: colors.textPrimary, fontWeight: '700' },
  note: { color: colors.textSecondary, fontSize: 11 },
  transcript: { alignSelf: 'stretch', backgroundColor: colors.cardPaper, borderRadius: 16, borderWidth: 1, borderColor: colors.borderSoft },
  transcriptContent: { paddingHorizontal: 15, paddingVertical: 10, gap: 10 },
  line: { fontSize: 16, lineHeight: 24, fontWeight: '600', color: colors.textSecondary },
  activeLine: { color: colors.textPrimary },
  highlight: { color: '#352500', backgroundColor: '#FFDC66' },
}));
