import { Platform, TurboModuleRegistry } from 'react-native';
import * as Speech from 'expo-speech';
import { preparePlaybackAudioSession } from './playbackAudioSession';
import { pickNarrationVoice, voicesForNarrationChoice } from '../utils/bookNarration';

let activeMale;

export function stopSpeech() {
  if (!activeMale) return Speech.stop();
  activeMale.stopped = true;
  activeMale.queue.clear();
  activeMale.cancel?.();
  activeMale = undefined;
}

export function prefetchSpeech(passages, session, rate) {
  if (!session.backend || session.stopped) return;
  for (const { start, passage, prosody } of passages) {
    if (!session.queue.has(start)) {
      const work = session.backend.bufferMaleVoice(session, passage, rate * (prosody?.pace ?? 1));
      session.queue.set(start, work.catch(() => null));
    }
  }
}

export async function prepareSpeech(language, choice) {
  const ios = Platform.OS === 'ios';
  const vietnameseMale = language.startsWith('vi') && choice === 'male';
  // Loading either Sherpa entry point eagerly enforces both native modules.
  if (vietnameseMale && TurboModuleRegistry.get('SherpaOnnx') && TurboModuleRegistry.get('ReactNativeFs')) {
    const backend = await import('./vietnameseMaleVoice.native').catch(() => null);
    if (backend) {
      await preparePlaybackAudioSession();
      return { backend, queue: new Map(), stopped: false, cancel: null };
    }
  }
  const voices = await Speech.getAvailableVoicesAsync();
  const pick = (available) => pickNarrationVoice(available.filter(({ quality }) => quality === Speech.VoiceQuality.Enhanced), language)
    || pickNarrationVoice(available, language);
  const preferred = pick(voicesForNarrationChoice(voices, choice));
  if (vietnameseMale && !preferred) {
    return { unavailableMessage: 'Thiết bị chưa có giọng nam tiếng Việt. Hãy chọn Tự động hoặc dùng bản cài BookHaven có giọng Nam Tự Tin.' };
  }
  if (ios && (choice === 'male' || choice === 'female') && !preferred) {
    const gender = choice === 'male' ? 'nam' : 'nữ';
    const label = language.startsWith('vi') ? 'tiếng Việt' : 'tiếng Anh';
    return {
      unavailableMessage: `iPhone chưa cung cấp giọng ${gender} ${label} cho BookHaven. Hãy chọn Tự động hoặc thử tải thêm giọng trong Cài đặt → Trợ năng → Đọc và nói.`,
    };
  }
  const voice = preferred ?? pick(voices);
  if (!voice) return undefined;
  if (ios) {
    await preparePlaybackAudioSession();
  }
  return {
    voice,
    pitch: preferred || choice === 'auto' ? 0.95 : choice === 'male' ? 0.75 : 1.08,
  };
}

export function speak(text, session, rate, callbacks) {
  if (session.backend) {
    activeMale = session;
    const { start, following, baseRate } = callbacks;
    const audio = session.queue.get(start) ?? session.backend.bufferMaleVoice(session, text, rate);
    session.queue.delete(start);
    prefetchSpeech(following, session, baseRate);
    return session.backend.playMaleVoice(audio, session, callbacks);
  }
  const { voice, pitch } = session;
  const { prosody, onStart, onBoundary, onDone, onStopped, onError } = callbacks;
  Speech.speak(text, {
    voice: voice.identifier,
    language: Platform.OS === 'android' ? voice.language.split(/[-_]/)[0] : voice.language,
    useApplicationAudioSession: true,
    pitch: pitch * (prosody?.pitch ?? 1),
    rate,
    onStart,
    onBoundary,
    onDone,
    onStopped,
    onError,
  });
}
