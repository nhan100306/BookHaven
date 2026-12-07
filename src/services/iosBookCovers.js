import { Asset } from 'expo-asset';
import { Directory, File, Paths } from 'expo-file-system';
import { addNetworkStateListener } from 'expo-network';
import { Platform } from 'react-native';
import { create } from 'zustand';
import sampleBooks from '../data/sampleBooks';

export const useSavedBookCovers = create(() => ({}));
let pending = Promise.resolve();

async function saveCover(directory, book) {
  const asset = Asset.fromModule(book.cover_image);
  const name = `${book.id}-${asset.hash}.${asset.type}`;
  const saved = new File(directory, name);
  if (!saved.exists) {
    await asset.downloadAsync();
    const uri = asset.localUri ?? asset.uri;
    if (!uri?.startsWith('file://')) return;

    // Publish only a complete copy, even if the app closes while saving.
    const staged = new File(directory, `${name}.part`);
    if (staged.exists) staged.delete();
    await new File(uri).copy(staged);
    await staged.move(saved);
  }
  useSavedBookCovers.setState({ [book.id]: saved.uri });
}

export function startSavingIOSCovers() {
  if (Platform.OS !== 'ios') return;

  let stopped = false;
  const sync = () => {
    pending = pending.then(async () => {
      if (stopped) return;
      const directory = new Directory(Paths.document, 'bookhaven-covers');
      directory.create({ idempotent: true, intermediates: true });
      await Promise.allSettled(sampleBooks.map((book) => saveCover(directory, book)));
    }).catch(() => {});
  };

  sync();
  const subscription = addNetworkStateListener(({ isConnected }) => {
    if (isConnected) sync();
  });
  return () => {
    stopped = true;
    subscription.remove();
  };
}
