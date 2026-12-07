import { Platform } from 'react-native';
import { setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';

export async function preparePlaybackAudioSession() {
  await setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    interruptionMode: 'doNotMix',
  });
  if (Platform.OS === 'ios') {
    await setIsAudioActiveAsync(true);
  }
}
