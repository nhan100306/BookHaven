import { Asset } from 'expo-asset';
import { Platform } from 'react-native';
import sampleBooks from '../data/sampleBooks';

export async function saveWebCovers() {
  if (Platform.OS !== 'web' || __DEV__ || !globalThis.navigator?.serviceWorker) return;

  const basePath = process.env.EXPO_BASE_URL || '';
  await navigator.serviceWorker.register(`${basePath}/bookhaven-offline.js`);
  const registration = await navigator.serviceWorker.ready;
  const covers = sampleBooks.map((book) => Asset.fromModule(book.cover_image).uri);
  const scripts = Array.from(document.querySelectorAll('script[src]'), (script) => script.src);
  registration.active?.postMessage({ type: 'save-covers', assets: [...covers, ...scripts] });
}
