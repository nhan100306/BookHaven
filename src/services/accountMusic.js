import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountKey, supabase, useAccount } from './bookhavenAuth';
import { listLocalTracks, readTrackBody, removeLocalTrack, saveLocalTracks } from './localTracks';

export const MAX_ACCOUNT_TRACK_BYTES = 50 * 1024 * 1024;
const bucket = () => supabase.storage.from('bookhaven-personal-music');
const active = (userId) => useAccount.getState().session?.user.id === userId;
const libraryKey = (userId) => accountKey(userId, 'music-cloud-list');
const deletionPrefix = (userId) => accountKey(userId, 'music-delete:');
const flights = new Map();
const audioTypes = {
  mp3: 'audio/mpeg', m4a: 'audio/mp4', mp4: 'audio/mp4', wav: 'audio/wav',
  aac: 'audio/aac', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac',
  webm: 'audio/webm', aiff: 'audio/aiff', caf: 'audio/x-caf',
};

function objectName(name) {
  const encoded = Array.from(name).slice(0, 180).map((part) => part.codePointAt(0).toString(36)).join('-');
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + '__' + encoded;
}

function cloudTrack(object) {
  const encoded = object.name.split('__')[1];
  if (!encoded || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(encoded)) return null;
  const codes = encoded.split('-').map((part) => parseInt(part, 36));
  if (codes.some((code) => code > 0x10ffff)) return null;
  return { id: 'cloud:' + object.name, cloudName: object.name, name: String.fromCodePoint(...codes),
    addedAt: Date.parse(object.created_at) || 0 };
}

async function getCloudList(userId) {
  return JSON.parse(await AsyncStorage.getItem(libraryKey(userId)) ?? '[]');
}

async function deletionKeys(userId) {
  const prefix = deletionPrefix(userId);
  return (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
}

export async function listPersonalTracks(userId) {
  const local = await listLocalTracks(userId);
  if (!userId) return local;
  const [cloud, removed] = await Promise.all([getCloudList(userId), deletionKeys(userId)]);
  const uploaded = new Set(cloud.map((track) => track.cloudName));
  const localNames = new Set(local.map((track) => track.cloudName));
  const hidden = new Set(removed.map((key) => key.slice(deletionPrefix(userId).length)));
  return [
    ...local.map((track) => ({ ...track, synced: uploaded.has(track.cloudName) })),
    ...cloud.filter((track) => !localNames.has(track.cloudName)).map((track) => ({ ...track, synced: true })),
  ].filter((track) => !hidden.has(track.cloudName)).sort((a, b) => b.addedAt - a.addedAt);
}

export function addPersonalFiles(assets, userId) {
  return saveLocalTracks(userId ? assets.map((asset) => ({ ...asset, cloudName: objectName(asset.name) })) : assets, userId);
}

export async function deletePersonalTrack(track, userId) {
  if (userId && track.cloudName) {
    await AsyncStorage.setItem(deletionPrefix(userId) + track.cloudName, '1');
  }
  await removeLocalTrack(track.id, userId);
}

async function fetchCloudList(userId) {
  const tracks = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await bucket().list(userId, { offset, limit: 100, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    tracks.push(...data.map(cloudTrack).filter(Boolean));
    if (data.length < 100) return tracks;
  }
}

async function syncOnce(userId) {
  if (!active(userId)) return;
  const deletionBase = deletionPrefix(userId);
  const deleted = await deletionKeys(userId);
  for (const key of deleted) {
    if (!active(userId)) return;
    const name = key.slice(deletionBase.length);
    const local = (await listLocalTracks(userId)).find((track) => track.cloudName === name);
    if (local) await removeLocalTrack(local.id, userId);
    const { error } = await bucket().remove([userId + '/' + name]);
    if (error) throw error;
  }

  if (!active(userId)) return;
  const [previous, remote] = await Promise.all([getCloudList(userId), fetchCloudList(userId)]);
  const known = new Set(previous.map((track) => track.cloudName));
  const present = new Set(remote.map((track) => track.cloudName));
  let failed = false;
  for (const track of await listLocalTracks(userId)) {
    if (!active(userId)) return;
    if (!track.cloudName || present.has(track.cloudName)) continue;
    if (known.has(track.cloudName)) {
      await removeLocalTrack(track.id, userId);
      continue;
    }
    if (track.size > MAX_ACCOUNT_TRACK_BYTES || await AsyncStorage.getItem(deletionBase + track.cloudName)) continue;
    try {
      const extension = track.name.split('.').at(-1)?.toLowerCase();
      const contentType = track.mimeType?.startsWith('audio/') ? track.mimeType : audioTypes[extension] ?? 'audio/mpeg';
      const body = await readTrackBody(track, contentType);
      if (!active(userId)) return;
      const { error } = await bucket().upload(userId + '/' + track.cloudName, body, { contentType, upsert: false });
      if (error && Number(error.statusCode) !== 409) throw error;
      remote.push({ id: 'cloud:' + track.cloudName, cloudName: track.cloudName, name: track.name, addedAt: track.addedAt });
    } catch {
      failed = true;
    }
  }
  await AsyncStorage.setItem(libraryKey(userId), JSON.stringify(remote));
  if (deleted.length) await AsyncStorage.multiRemove(deleted);
  if (failed) throw new Error('Some tracks could not sync');
}

export function syncPersonalTracks(userId) {
  if (!userId || !supabase || !active(userId)) return Promise.resolve();
  const existing = flights.get(userId);
  if (existing) {
    existing.repeat = true;
    return existing.promise;
  }
  const flight = { repeat: false };
  flight.promise = (async () => {
    let failure;
    do {
      flight.repeat = false;
      failure = null;
      try {
        await syncOnce(userId);
      } catch (error) {
        failure = error;
      }
    } while (flight.repeat && active(userId));
    if (failure) throw failure;
  })().finally(() => flights.delete(userId));
  flights.set(userId, flight);
  return flight.promise;
}

export async function getPrivateTrackUrl(userId, cloudName) {
  if (!supabase || !active(userId)) throw new Error('Account changed');
  const { data, error } = await bucket().createSignedUrl(userId + '/' + cloudName, 3600);
  if (error) throw error;
  return data.signedUrl;
}
