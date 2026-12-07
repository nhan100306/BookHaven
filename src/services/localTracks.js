import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';

const STORAGE_KEY = '@bookhaven_personal_tracks';
const musicDirectory = new Directory(Paths.document, 'personal-music');
const storedNamePattern = /^\d+-[a-z0-9]+(?:\.[a-z0-9]+)?$/;
let pendingWrite = Promise.resolve();

function writeTracks(write) {
  const task = pendingWrite.then(write);
  pendingWrite = task.catch(() => {});
  return task;
}

async function readTracks() {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  return saved ? JSON.parse(saved) : [];
}

function deleteCopy(file) {
  try {
    if (file.exists) file.delete();
  } catch {
    // The playlist is already updated even if the local copy was cleaned up elsewhere.
  }
}

export async function listLocalTracks() {
  await pendingWrite;
  return readTracks();
}

export function saveLocalTracks(assets) {
  return writeTracks(async () => {
    const current = await readTracks();
    const imported = [];
    const copies = [];
    musicDirectory.create({ idempotent: true, intermediates: true });
    try {
      for (const asset of assets) {
        const id = ['personal', asset.name, asset.size, asset.lastModified].join(':');
        if (current.some((track) => track.id === id) || imported.some((track) => track.id === id)) continue;

        const extension = asset.name.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase() || '';
        const storedName = Date.now() + '-' + Math.random().toString(36).slice(2) + extension;
        const copy = new File(musicDirectory, storedName);
        copies.push(copy);
        await new File(asset.uri).copy(copy);
        imported.push({ id, name: asset.name, uri: copy.uri, storedName });
      }
      const next = [...imported, ...current];
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    } catch (error) {
      copies.forEach(deleteCopy);
      throw error;
    }
  });
}

export function removeLocalTrack(id) {
  return writeTracks(async () => {
    const current = await readTracks();
    const track = current.find((item) => item.id === id);
    const next = current.filter((item) => item.id !== id);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    if (track?.storedName && storedNamePattern.test(track.storedName)) {
      deleteCopy(new File(musicDirectory, track.storedName));
    }
    return next;
  });
}
