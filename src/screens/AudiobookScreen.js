import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import AudiobookArtwork from '../components/AudiobookArtwork';
import PersonalMusicPanel from '../components/PersonalMusicPanel';
import { useSuspendPersonalMusic } from '../context/PersonalMusicContext';
import useBookNarration from '../hooks/useBookNarration';
import { preparePlaybackAudioSession } from '../services/playbackAudioSession';
import { useReaderSettings } from '../stores/useReaderSettings';
import { createThemeStyles, useAppTheme } from '../theme/AppTheme';
import { canNarrateChapter, chapterRecording, chapterText, narrationLabel, narrationLanguage, prepareNarration, recordingWord, SECONDS_PER_WORD } from '../utils/bookNarration';
import { readerRoute } from '../utils/readerRoute';

const RATES = [0.75, 0.9, 1, 1.25, 1.5, 2];
const TIMER_MINUTES = [0, 5, 15, 30, 45, 60];
const VOICES = [
  { id: 'auto', label: 'Tự động' },
  { id: 'male', label: 'Giọng nam' },
  { id: 'female', label: 'Giọng nữ' },
];

function formatTime(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

export default function AudiobookScreen({ book, initialChapterIndex }) {
  const { colors, mode: themeMode, titleFont } = useAppTheme();
  const styles = themedStyles[themeMode];
  const suspendMusic = useSuspendPersonalMusic();
  const language = narrationLanguage(book);
  const english = language.startsWith('en');
  const voiceKey = english ? 'englishNarrationVoice' : 'narrationVoice';
  const voiceChoice = useReaderSettings((state) => state.settings[voiceKey]) || 'auto';
  const updateSettings = useReaderSettings((state) => state.update);
  const contentRef = useRef(null);
  const chapters = useMemo(() => book.chapters.map((chapter, bookIndex) => ({ ...chapter, bookIndex }))
    .filter((chapter) => canNarrateChapter(book, chapter)), [book]);
  const [index, setIndex] = useState(() => Math.max(0, chapters.findIndex((chapter) => chapter.bookIndex === initialChapterIndex)));
  const [rate, setRate] = useState(() => chapterRecording(chapters[index]) ? 1 : 0.9);
  const [timer, setTimer] = useState(null);
  const [menu, setMenu] = useState(null);
  const [showMusic, setShowMusic] = useState(false);
  const [recordingError, setRecordingError] = useState('');
  const [starting, setStarting] = useState(false);
  const command = useRef(0);
  const autoplayRecording = useRef(false);
  const current = chapters[index];
  const narrationStyle = language.startsWith('vi')
    ? (book.category === 'Truyện thơ' || book.category === 'Khúc ngâm' ? 'verse' : 'prose')
    : undefined;
  const sectionName = book.content_kind === 'summary' || book.content_kind === 'comic' ? 'Trang' : 'Chương';
  const recordingSource = chapterRecording(current);
  const recording = useAudioPlayer(recordingSource);
  const status = useAudioPlayerStatus(recording);
  const recordingRef = useRef(recording);
  const handledFinish = useRef(false);
  const narration = useMemo(() => prepareNarration(chapterText(book, current), narrationStyle), [book, current, narrationStyle]);
  const {
    play, pause: pauseSpeech, seek, position, spokenWord, playing: speechPlaying, loading: speechLoading, error, getResumeWord,
  } = useBookNarration(language);
  const totalWords = narration.offsets.length;
  const shouldPlayRecording = (chapter, choice) => Boolean(chapterRecording(chapter) &&
    (!english || choice === 'auto' || !chapterText(book, chapter).trim()));
  const recorded = shouldPlayRecording(current, voiceChoice);
  const duration = recorded ? status.duration || 0 : totalWords * SECONDS_PER_WORD;
  const elapsed = recorded ? status.currentTime || 0 : position * SECONDS_PER_WORD;
  const transcriptWord = recorded ? recordingWord(elapsed, duration, totalWords) : spokenWord;
  const playing = recorded ? Boolean(starting || status.playing) : speechPlaying;

  useEffect(() => { recordingRef.current = recording; }, [recording]);

  const pause = useCallback(() => {
    command.current += 1;
    autoplayRecording.current = false;
    setStarting(false);
    const player = recordingRef.current;
    player.pause();
    pauseSpeech();
  }, [pauseSpeech, setStarting]);

  const playRecording = useCallback(async (resumeAt) => {
    const request = ++command.current;
    setStarting(true);
    setRecordingError('');
    try {
      await preparePlaybackAudioSession();
      if (request !== command.current) return;
      if (resumeAt !== undefined) await recording.seekTo(resumeAt);
      else if (recording.duration > 0 && recording.currentTime >= recording.duration - 0.1) await recording.seekTo(0);
      if (request !== command.current) return;
      handledFinish.current = false;
      recording.setPlaybackRate(rate);
      recording.play();
    } catch {
      if (request === command.current) setRecordingError('Không phát được bản thu sách nói.');
    } finally {
      if (request === command.current) setStarting(false);
    }
  }, [rate, recording, setRecordingError, setStarting]);

  useEffect(() => {
    if (!recorded || !autoplayRecording.current) return;
    autoplayRecording.current = false;
    playRecording();
  }, [index, recorded, playRecording]);

  useFocusEffect(useCallback(() => () => {
    pause();
    setTimer(null);
  }, [pause, setTimer]));

  useFocusEffect(useCallback(() => {
    if (!showMusic) return suspendMusic();
  }, [showMusic, suspendMusic]));

  useEffect(() => {
    if (!timer) return;
    const timeout = setTimeout(() => {
      pause();
      setTimer(null);
    }, Math.max(0, timer.deadline - Date.now()));
    return () => clearTimeout(timeout);
  }, [pause, timer]);

  const playChapter = (chapterIndex, word, speed, voice = voiceChoice) => {
    const chapter = chapters[chapterIndex];
    play(chapterIndex === index ? narration : prepareNarration(chapterText(book, chapter), narrationStyle), word, speed, voice, () => {
      const next = chapters[chapterIndex + 1];
      if (!next) return;
      const nextRecording = shouldPlayRecording(next, voice);
      if (nextRecording) autoplayRecording.current = true;
      setIndex(chapterIndex + 1);
      if (nextRecording) seek(0);
      else playChapter(chapterIndex + 1, 0, speed, voice);
    });
  };

  const chooseChapter = (nextIndex, resume = playing) => {
    const chapter = chapters[nextIndex];
    if (!chapter || nextIndex === index) {
      setMenu(null);
      return;
    }
    pause();
    setRecordingError('');
    setIndex(nextIndex);
    setMenu(null);
    if (resume && shouldPlayRecording(chapter, voiceChoice)) autoplayRecording.current = true;
    else if (resume) playChapter(nextIndex, 0, rate);
    else seek(0);
  };

  const onRecordingStatus = useEffectEvent(({ didJustFinish }) => {
    if (!didJustFinish || handledFinish.current) return;
    handledFinish.current = true;
    if (chapters[index + 1]) chooseChapter(index + 1, true);
  });

  useEffect(() => {
    if (!recorded) return;
    const subscription = recording.addListener('playbackStatusUpdate', (update) => onRecordingStatus(update));
    return () => subscription.remove();
  }, [recorded, recording]);

  const seekSeconds = (seconds) => {
    if (recorded) {
      if (duration) recording.seekTo(Math.max(0, Math.min(duration, seconds))).catch(() => {
        setRecordingError('Không tua được bản thu sách nói.');
      });
      return;
    }
    const word = Math.max(0, Math.min(totalWords - 1, Math.round(seconds / SECONDS_PER_WORD)));
    if (playing) playChapter(index, word, rate);
    else seek(word);
  };

  const togglePlayback = () => {
    if (playing) pause();
    else if (recorded) playRecording();
    else playChapter(index, position >= totalWords ? 0 : position, rate);
  };

  const leave = () => {
    pause();
    if (router.canGoBack()) router.back();
    else router.replace('/audio');
  };

  const openReading = () => {
    pause();
    router.dismissTo(readerRoute(book, false, current.bookIndex));
  };

  const selectTab = (music) => {
    if (showMusic === music) return;
    if (music) pause();
    setShowMusic(music);
    contentRef.current?.scrollTo({ y: 0, animated: false });
  };

  const options = menu === 'voice'
    ? VOICES.map(({ id, label }) => ({
      label,
      selected: id === voiceChoice,
      select: () => {
        setMenu(null);
        if (id === voiceChoice) return;
        const resumeWord = recorded ? Math.max(0, transcriptWord) : getResumeWord();
        const nextRecorded = shouldPlayRecording(current, id);
        updateSettings({ [voiceKey]: id });
        if (recorded) pause();
        if (nextRecorded) {
          pauseSpeech();
          const time = (status.duration || recording.duration || 0) * Math.min(resumeWord / totalWords, 1);
          if (playing) playRecording(time);
          else recording.seekTo(time).catch(() => setRecordingError('Không tua được bản thu sách nói.'));
        } else if (playing) {
          playChapter(index, resumeWord, rate, id);
        } else {
          seek(resumeWord);
        }
      },
    }))
    : menu === 'chapters'
    ? chapters.map((chapter, chapterIndex) => ({
      label: `${sectionName} ${chapter.chapter_number || chapterIndex + 1} · ${chapter.title}`,
      selected: chapterIndex === index,
      select: () => chooseChapter(chapterIndex),
    }))
    : menu === 'rate'
      ? RATES.map((speed) => ({
        label: speed + '×',
        selected: speed === rate,
        select: () => {
          setRate(speed);
          if (recorded) recording.setPlaybackRate(speed);
          else if (playing && speed !== rate) playChapter(index, getResumeWord(), speed);
          setMenu(null);
        },
      }))
      : TIMER_MINUTES.map((minutes) => ({
        label: minutes ? minutes + ' phút' : 'Tắt hẹn giờ',
        selected: minutes === (timer?.minutes || 0),
        select: () => {
          setTimer(minutes ? { minutes, deadline: Date.now() + minutes * 60000 } : null);
          setMenu(null);
        },
      }));

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.shell}>
        <View style={styles.header}>
          <IconButton styles={styles} colors={colors} name="chevron-down" label="Quay lại" onPress={leave} />
          <Text style={styles.headerTitle}>KHÔNG GIAN ÂM THANH</Text>
          {showMusic ? <View style={styles.iconButton} /> : (
            <IconButton styles={styles} colors={colors} name="ellipsis-horizontal" label="Mở mục lục sách nói" onPress={() => setMenu('chapters')} />
          )}
        </View>

        <View style={styles.segment}>
          <Pressable
            style={[styles.segmentItem, !showMusic && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: !showMusic }}
            onPress={() => selectTab(false)}
          ><Text style={showMusic ? styles.muted : styles.selectedText}>Sách nói</Text></Pressable>
          <Pressable
            style={[styles.segmentItem, showMusic && styles.segmentActive]}
            accessibilityRole="tab"
            accessibilityState={{ selected: showMusic }}
            onPress={() => selectTab(true)}
          ><Text style={showMusic ? styles.selectedText : styles.muted}>Nhạc cá nhân</Text></Pressable>
        </View>

        <ScrollView ref={contentRef} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {!showMusic && (
            <>
              <AudiobookArtwork book={book} sectionId={current.id} narration={narration} word={transcriptWord} recorded={recorded}
                voiceLabel={voiceChoice === 'auto' ? null : VOICES.find(({ id }) => id === voiceChoice)?.label}
                onChooseVoice={totalWords > 0 && (english || !recorded) ? () => setMenu('voice') : undefined} />
              <Text style={[styles.title, titleFont]}>{book.title.normalize('NFC')}</Text>
              <Text style={styles.byline}>{book.author} · {narrationLabel(book)}</Text>
              {recorded && <Text style={styles.muted}>{current.audioNarrator} · Bản thu sẵn</Text>}
              {(book.content_kind === 'book_info' || book.content_kind === 'summary') && <Text style={styles.muted}>{book.badge_text}</Text>}
              <Text style={styles.chapter}>{sectionName} {current.chapter_number || index + 1} · {current.title}</Text>

              <View style={styles.timeline}>
                <Slider
                  accessibilityLabel={recorded ? 'Tiến độ nghe' : 'Tiến độ nghe ước tính'}
                  minimumValue={0}
                  maximumValue={Math.max(1, duration)}
                  value={Math.min(duration, elapsed)}
                  minimumTrackTintColor={colors.accentAmber}
                  maximumTrackTintColor={colors.borderSoft}
                  thumbTintColor={colors.accentAmber}
                  onSlidingComplete={seekSeconds}
                />
                <View style={styles.times}>
                  <Text style={styles.muted}>{formatTime(elapsed)}</Text>
                  <Text style={styles.muted}>{recorded ? '' : '≈ '}{formatTime(duration)}</Text>
                </View>
              </View>

              <View style={styles.transport}>
                <IconButton styles={styles} colors={colors} name="play-skip-back-outline" label={`${sectionName} trước`} disabled={index === 0} onPress={() => chooseChapter(index - 1)} />
                <IconButton styles={styles} colors={colors} name="play-back-outline" label="Lùi 15 giây" caption="15" onPress={() => seekSeconds(elapsed - 15)} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={playing ? 'Tạm dừng' : 'Phát sách nói'}
                  style={styles.play}
                  onPress={togglePlayback}
                >
                  <Ionicons name={playing ? 'pause' : 'play'} size={26} color={colors.onAction} />
                </Pressable>
                <IconButton styles={styles} colors={colors} name="play-forward-outline" label="Tiến 15 giây" caption="15" onPress={() => seekSeconds(elapsed + 15)} />
                <IconButton styles={styles} colors={colors} name="play-skip-forward-outline" label={`${sectionName} sau`} disabled={index === chapters.length - 1} onPress={() => chooseChapter(index + 1)} />
              </View>

              {!recorded && speechLoading && <Text accessibilityLiveRegion="polite" style={styles.muted}>Đang chuẩn bị giọng đọc…</Text>}
              {(recorded ? recordingError || status.error : error) ? (
                <Text accessibilityLiveRegion="polite" style={styles.error}>
                  {recorded ? recordingError || 'Không phát được bản thu sách nói.' : error}
                </Text>
              ) : null}

              <View style={styles.tools}>
                <Pressable style={styles.tool} accessibilityRole="button" accessibilityLabel="Tốc độ đọc" onPress={() => setMenu('rate')}>
                  <Text style={styles.selectedText}>{Number.isInteger(rate) ? rate.toFixed(1) : rate}×</Text>
                  <Text style={styles.muted}>Tốc độ</Text>
                </Pressable>
                <Pressable style={styles.tool} accessibilityRole="button" onPress={() => setMenu('timer')}>
                  <Ionicons name="timer-outline" size={21} color={colors.accentAmber} />
                  <Text style={styles.muted}>{timer ? 'Tắt sau ' + timer.minutes + ' phút' : 'Hẹn giờ tắt'}</Text>
                </Pressable>
                <Pressable style={styles.tool} accessibilityRole="button" onPress={() => setMenu('chapters')}>
                  <Ionicons name="list-outline" size={21} color={colors.accentAmber} />
                  <Text style={styles.muted}>{sectionName}</Text>
                </Pressable>
              </View>

              <Pressable style={styles.backToReading} accessibilityRole="button" onPress={openReading}>
                <Text style={styles.selectedText}>Trở lại trang đọc</Text>
              </Pressable>
            </>
          )}
          {showMusic && <PersonalMusicPanel />}
        </ScrollView>
      </View>

      <Modal visible={Boolean(menu)} transparent animationType="fade" onRequestClose={() => setMenu(null)}>
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} accessible={false} focusable={false} onPress={() => setMenu(null)} />
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.menuTitle}>{{
                chapters: `Chọn ${sectionName.toLowerCase()}`, rate: 'Tốc độ đọc', timer: 'Hẹn giờ tắt', voice: 'Chọn giọng đọc',
              }[menu]}</Text>
              <IconButton styles={styles} colors={colors} name="close" label="Đóng" onPress={() => setMenu(null)} />
            </View>
            <ScrollView style={styles.menuList}>
              {options.map(({ label, selected, select }) => (
                <Pressable key={label} style={[styles.option, selected && styles.selectedOption]} accessibilityRole="button" accessibilityState={{ selected }} onPress={select}>
                  <Text style={styles.optionText}>{label}</Text>
                  {selected && <Ionicons name="checkmark" size={18} color={colors.accentAmber} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function IconButton({ styles, colors, name, label, caption, disabled, onPress }) {
  return (
    <Pressable style={[styles.iconButton, disabled && styles.disabled]} accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}>
      <Ionicons name={name} size={21} color={colors.accentBrown} />
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </Pressable>
  );
}

const themedStyles = createThemeStyles((colors) => ({
  screen: { flex: 1 },
  shell: { flex: 1, width: '100%', maxWidth: 460, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 4 },
  content: { alignItems: 'center', paddingBottom: 22 },
  header: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  headerTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.7, color: colors.textSecondary },
  segment: { alignSelf: 'stretch', flexDirection: 'row', backgroundColor: colors.cardInset, borderRadius: 12, padding: 4, marginTop: 9 },
  segmentItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 36, borderRadius: 9 },
  segmentActive: { backgroundColor: colors.cardPaper },
  muted: { color: colors.textSecondary, fontSize: 12 },
  selectedText: { color: colors.accentAmber, fontSize: 13, fontWeight: '700' },
  title: { color: colors.textPrimary, textAlign: 'center', fontSize: 29, lineHeight: 38 },
  byline: { marginTop: 5, fontSize: 13, color: colors.textSecondary, textAlign: 'center' },
  chapter: { marginTop: 8, fontSize: 13, fontWeight: '600', color: colors.accentAmber, textAlign: 'center' },
  timeline: { alignSelf: 'stretch', marginTop: 13 },
  times: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  transport: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 1, marginTop: 12 },
  iconButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  caption: { color: colors.textSecondary, fontSize: 9, marginTop: 2 },
  disabled: { opacity: 0.35 },
  play: { width: 66, height: 66, borderRadius: 33, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action, shadowColor: '#804200', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.26, shadowRadius: 5, elevation: 4 },
  error: { color: colors.ribbonRed, textAlign: 'center', fontSize: 13, lineHeight: 20, marginTop: 10 },
  tools: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-around', marginTop: 13 },
  tool: { flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center', gap: 4 },
  backToReading: { paddingHorizontal: 30, minHeight: 42, justifyContent: 'center', borderRadius: 24, backgroundColor: colors.cardInset, marginTop: 14 },
  scrim: { flex: 1, padding: 18, backgroundColor: 'rgba(38,28,20,0.48)', alignItems: 'center', justifyContent: 'center' },
  sheet: { width: '100%', maxWidth: 440, maxHeight: '86%', padding: 16, borderRadius: 17, backgroundColor: colors.bgPaper },
  menuTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 18 },
  menuList: { flexShrink: 1, flexGrow: 0 },
  option: { minHeight: 46, borderRadius: 9, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedOption: { backgroundColor: colors.cardInset },
  optionText: { flex: 1, color: colors.textPrimary, fontSize: 14 },
}));
