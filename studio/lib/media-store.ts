function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('placeform-media', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('media');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function writeMedia(write: (store: IDBObjectStore) => void) {
  const db = await openDB();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('media', 'readwrite');
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(tx.error ?? new Error('The media write was aborted.'));
      try {
        write(tx.objectStore('media'));
      } catch (error) {
        // A synchronous exception does not roll back already queued requests.
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}
export function saveMedia(key: string, blob: Blob) {
  return writeMedia((store) => {
    store.put(blob, key);
  });
}

// Insert only new keys so rollback can never remove an existing reference.
export async function stageMedia(entries: [string, Blob][]) {
  await writeMedia((store) => {
    for (const [key, blob] of entries) store.add(blob, key);
  });
  return () =>
    writeMedia((store) => {
      for (const [key] of entries) store.delete(key);
    });
}

export async function loadMedia(key: string) {
  const db = await openDB();
  return new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction('media');
    const r = tx.objectStore('media').get(key);
    r.onsuccess = () => {
      db.close();
      resolve(r.result);
    };
    r.onerror = () => {
      db.close();
      reject(r.error);
    };
  });
}
