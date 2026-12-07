const STORE = 'tracks';

function openLibrary() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('bookhaven-music', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function runTrackTransaction(mode, operation) {
  const library = await openLibrary();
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

export async function listLocalTracks() {
  const tracks = await runTrackTransaction('readonly', (store) => store.getAll());
  return tracks.sort((first, second) => second.addedAt - first.addedAt);
}

export async function saveLocalTracks(assets) {
  try {
    if (assets.some(({ file }) => !file)) throw new Error('Missing local audio file');
    const addedAt = Date.now();
    await runTrackTransaction('readwrite', (store) => {
      assets.forEach(({ name, file, size, lastModified }) => {
        const id = ['personal', name, size, lastModified].join(':');
        store.put({ id, name, file, addedAt });
      });
    });
    return listLocalTracks();
  } finally {
    assets.forEach(({ uri }) => URL.revokeObjectURL(uri));
  }
}

export async function removeLocalTrack(id) {
  await runTrackTransaction('readwrite', (store) => store.delete(id));
  return listLocalTracks();
}
