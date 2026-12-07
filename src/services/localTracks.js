import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { accountKey } from './bookhavenAuth';

const STORAGE_KEY = '@bookhaven_personal_tracks';
const musicDirectory = (userId) => new Directory(Paths.document, 'personal-music', ...(userId ? [userId] : []));
const storedNamePattern = /^\d+-[a-z0-9]+(?:\.[a-z0-9]+)?$/;
let pendingWrite = Promise.resolve();

function writeTracks(write) {
  const task = pendingWrite.then(write);
  pendingWrite = task.catch(() => {});
  return task;
}

async function readTracks(userId) {
  const saved = await AsyncStorage.getItem(accountKey(userId, STORAGE_KEY));
  return saved ? JSON.parse(saved).map((track) => ({
    ...track, uri: track.storedName ? new File(musicDirectory(userId), track.storedName).uri : track.uri,
  })) : [];
}

function deleteCopy(file) {
  try {
    if (file.exists) file.delete();
  } catch {
    // The playlist is already updated even if the local copy was cleaned up elsewhere.
  }
}

export async function listLocalTracks(userId) {
  await pendingWrite;
  return readTracks(userId);
}

export function saveLocalTracks(assets, userId) {
  return writeTracks(async () => {
    const current = await readTracks(userId);
    const imported = [];
    const copies = [];
    const directory = musicDirectory(userId);
    directory.create({ idempotent: true, intermediates: true });
    try {
      for (const asset of assets) {
        const id = asset.id ?? ['personal', asset.name, asset.size, asset.lastModified].join(':');
        if (current.some((track) => track.id === id) || imported.some((track) => track.id === id)) continue;

        const extension = asset.name.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase() || '';
        const storedName = Date.now() + '-' + Math.random().toString(36).slice(2) + extension;
        const copy = new File(directory, storedName);
        copies.push(copy);
        await new File(asset.uri).copy(copy);
        imported.push({ id, name: asset.name, uri: copy.uri, storedName, mimeType: asset.mimeType, size: asset.size ?? copy.size, cloudName: asset.cloudName, addedAt: asset.addedAt ?? Date.now() });
      }
      const next = [...imported, ...current];
      await AsyncStorage.setItem(accountKey(userId, STORAGE_KEY), JSON.stringify(next));
      return next;
    } catch (error) {
      copies.forEach(deleteCopy);
      throw error;
    }
  });
}

export function removeLocalTrack(id, userId) {
  return writeTracks(async () => {
    const current = await readTracks(userId);
    const track = current.find((item) => item.id === id);
    const next = current.filter((item) => item.id !== id);
    await AsyncStorage.setItem(accountKey(userId, STORAGE_KEY), JSON.stringify(next));
    if (track?.storedName && storedNamePattern.test(track.storedName)) {
      deleteCopy(new File(musicDirectory(userId), track.storedName));
    }
    return next;
  });
}

export function readTrackBody(track) {
  return new File(track.uri).arrayBuffer();
}
