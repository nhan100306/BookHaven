import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import { preparePlaybackAudioSession } from './playbackAudioSession';
import { pickNarrationVoice, voicesForNarrationChoice } from '../utils/bookNarration';

export const stopSpeech = Speech.stop;
export const prefetchSpeech = null;

export async function prepareSpeech(language, choice) {
  const ios = Platform.OS === 'ios';
  const voices = await Speech.getAvailableVoicesAsync();
  const pick = (available) => pickNarrationVoice(available.filter(({ quality }) => quality === Speech.VoiceQuality.Enhanced), language)
    || pickNarrationVoice(available, language);
  const preferred = pick(voicesForNarrationChoice(voices, choice));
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

export function speak(text, { voice, pitch }, rate, { onStart, onBoundary, onDone, onStopped, onError }) {
  Speech.speak(text, {
    voice: voice.identifier,
    language: Platform.OS === 'android' ? voice.language.split(/[-_]/)[0] : voice.language,
    useApplicationAudioSession: true,
    pitch,
    rate,
    onStart,
    onBoundary,
    onDone,
    onStopped,
    onError,
  });
}
