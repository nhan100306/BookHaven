import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { prefetchSpeech, prepareSpeech, speak, stopSpeech } from '../services/narrationSpeech';
import { narrationChunk, SECONDS_PER_WORD } from '../utils/bookNarration';

const START_TIMEOUT = 45000;

export default function useBookNarration(language) {
  const run = useRef({ session: 0, word: 0, estimatedWord: null, clock: null, startTimeout: null });
  const [position, setPosition] = useState(0);
  const [spokenWord, setSpokenWord] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pause = useCallback(() => {
    const current = run.current;
    current.session += 1;
    clearInterval(current.clock);
    clearTimeout(current.startTimeout);
    current.word = current.estimatedWord ?? current.word;
    current.estimatedWord = null;
    setPosition(current.word);
    setPlaying(false);
    setLoading(false);
    Promise.resolve(stopSpeech()).catch(() => {});
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web' || !playing) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') pause();
    });
    if (AppState.currentState === 'background') pause();
    return () => subscription.remove();
  }, [pause, playing]);

  const seek = (word) => {
    pause();
    run.current.word = word;
    setPosition(word);
    setSpokenWord(word > 0 ? word : -1);
    setError('');
  };

  const play = async (narration, from, rate, voiceChoice, onComplete) => {
    const { offsets } = narration;
    if (!offsets.length) return;
    const current = run.current;
    const session = ++current.session;
    clearInterval(current.clock);
    clearTimeout(current.startTimeout);
    current.word = from;
    current.estimatedWord = null;
    setPosition(from);
    setSpokenWord(from > 0 ? from : -1);
    setError('');
    setPlaying(true);
    setLoading(true);
    const fail = (message) => {
      if (session !== current.session) return;
      pause();
      setError(message);
    };
    const playbackError = 'Không phát được giọng đọc lúc này. Hãy thử phát lại.';

    try {
      // Start the Web Audio session in the same user gesture as the Play button.
      current.startTimeout = setTimeout(() => fail(playbackError), START_TIMEOUT);
      const stopping = stopSpeech();
      const [voice] = await Promise.all([prepareSpeech(language, voiceChoice), stopping]);
      if (session !== current.session) return;
      if (voice?.unavailableMessage) {
        fail(voice.unavailableMessage);
        return;
      }
      if (!voice) {
        const label = language.startsWith('vi') ? 'tiếng Việt' : 'tiếng Anh';
        fail('Thiết bị chưa có giọng ' + label + '. Hãy thêm giọng này trong cài đặt chuyển văn bản thành giọng nói, rồi thử lại.');
        return;
      }

      const speakNext = (firstWord) => {
        if (session !== current.session) return;
        if (firstWord >= offsets.length) {
          clearTimeout(current.startTimeout);
          setPlaying(false);
          setLoading(false);
          onComplete();
          return;
        }
        const chunk = narrationChunk(narration, firstWord);
        const { start, nextWord, passage, prosody } = chunk;
        const passageRate = rate * (prosody?.pace ?? 1);
        let reportsWordBoundaries = false;
        current.word = firstWord;
        setPosition(firstWord);
        clearTimeout(current.startTimeout);
        current.startTimeout = setTimeout(() => fail(playbackError), START_TIMEOUT);

        try {
          const following = [];
          for (let ahead = nextWord; prefetchSpeech && ahead < offsets.length && following.length < 2;) {
            const next = narrationChunk(narration, ahead);
            following.push(next);
            ahead = next.nextWord;
          }
          speak(passage, voice, passageRate, {
            start,
            following,
            prosody,
            baseRate: rate,
            onBuffer: () => {
              if (session === current.session) setLoading(true);
            },
            onStart: ({ duration } = {}) => {
              if (session !== current.session) return;
              clearTimeout(current.startTimeout);
              clearInterval(current.clock);
              setLoading(false);
              setSpokenWord(firstWord);
              prefetchSpeech?.(following, voice, rate);
              const started = Date.now();
              const wordsPerSecond = duration > 0 ? (nextWord - firstWord) / duration : passageRate / SECONDS_PER_WORD;
              current.clock = setInterval(() => {
                const estimated = firstWord + Math.floor((Date.now() - started) * wordsPerSecond / 1000);
                if (!reportsWordBoundaries) {
                  current.estimatedWord = Math.min(nextWord - 1, estimated);
                  setPosition(current.estimatedWord);
                  setSpokenWord(current.estimatedWord);
                }
              }, 250);
            },
            onBoundary: ({ charIndex, name } = {}) => {
              if (session !== current.session || !Number.isFinite(charIndex) || name === 'sentence') return;
              reportsWordBoundaries = true;
              current.estimatedWord = null;
              while (current.word + 1 < nextWord && offsets[current.word + 1] <= start + charIndex) {
                current.word += 1;
              }
              setSpokenWord(current.word);
              setPosition(current.word);
            },
            onDone: () => {
              if (session !== current.session) return;
              clearInterval(current.clock);
              clearTimeout(current.startTimeout);
              current.word = nextWord;
              current.estimatedWord = null;
              setPosition(nextWord);
              setSpokenWord(nextWord - 1);
              if (prosody) {
                current.startTimeout = setTimeout(() => speakNext(nextWord), prosody.pauseMs / Math.sqrt(rate));
              } else {
                speakNext(nextWord);
              }
            },
            onStopped: () => {
              if (session === current.session) pause();
            },
            onError: () => fail(playbackError),
          });
        } catch {
          fail(playbackError);
        }
      };

      speakNext(from);
    } catch {
      fail(playbackError);
    }
  };

  return { play, pause, seek, position, spokenWord, playing, loading, error,
    getResumeWord: () => run.current.estimatedWord ?? run.current.word };
}
