const STORE = 'tracks';

function openLibrary(userId) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(userId ? 'bookhaven-music-' + userId : 'bookhaven-music', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTrackTransaction(userId, mode, operation) {
  const library = await openLibrary(userId);
  try {
    return await new Promise((resolve, reject) => {
      const transaction = library.transaction(STORE, mode);
      transaction.onabort = () => reject(transaction.error);
      const result = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(result?.result);
    });
  } finally {
    library.close();
  }
}

export async function listLocalTracks(userId) {
  const tracks = await runTrackTransaction(userId, 'readonly', (store) => store.getAll());
  return tracks.sort((first, second) => second.addedAt - first.addedAt);
}

export async function saveLocalTracks(assets, userId) {
  try {
    if (assets.some(({ file }) => !file)) throw new Error('Missing local audio file');
    await runTrackTransaction(userId, 'readwrite', (store) => {
      assets.forEach(({ id, name, file, size, lastModified, cloudName, addedAt }) => {
        const key = id ?? ['personal', name, size, lastModified].join(':');
        const request = store.get(key);
        request.onsuccess = () => {
          if (!request.result) store.put({ id: key, name, file, size: size ?? file.size, mimeType: file.type, addedAt: addedAt ?? Date.now(), cloudName });
        };
      });
    });
    return listLocalTracks(userId);
  } finally {
    assets.forEach(({ uri }) => { if (uri) URL.revokeObjectURL(uri); });
  }
}

export async function removeLocalTrack(id, userId) {
  await runTrackTransaction(userId, 'readwrite', (store) => store.delete(id));
  return listLocalTracks(userId);
}

export function readTrackBody(track, contentType) {
  return track.file.type === contentType ? track.file : track.file.slice(0, track.file.size, contentType);
}
