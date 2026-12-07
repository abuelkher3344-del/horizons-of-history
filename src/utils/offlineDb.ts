import { EncyclopediaEntry } from '../types/encyclopedia';

const DB_NAME = 'HorizonsOfHistoryDB';
const DB_VERSION = 1;
const STORE_ENTRIES = 'entries';
const STORE_META = 'meta';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB غير مدعوم في هذا المتصفح'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        db.createObjectStore(STORE_ENTRIES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export interface OfflineStatus {
  savedCount: number;
  savedAt: number | null;
  sizeKb: number;
}

export async function saveAllEntriesOffline(entries: EncyclopediaEntry[]): Promise<OfflineStatus> {
  const db = await openDb();
  const payloadBytes = new Blob([JSON.stringify(entries)]).size;
  const savedAt = Date.now();

  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
    const entryStore = tx.objectStore(STORE_ENTRIES);
    const metaStore = tx.objectStore(STORE_META);

    for (const entry of entries) {
      entryStore.put(entry);
    }
    const status: OfflineStatus = {
      savedCount: entries.length,
      savedAt,
      sizeKb: Math.max(1, Math.round(payloadBytes / 1024)),
    };
    metaStore.put({ key: 'offline_status', ...status });

    tx.oncomplete = () => {
      db.close();
      resolve(status);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getOfflineStatus(): Promise<OfflineStatus> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get('offline_status');
      req.onsuccess = () => {
        db.close();
        if (req.result) {
          resolve({
            savedCount: req.result.savedCount ?? 0,
            savedAt: req.result.savedAt ?? null,
            sizeKb: req.result.sizeKb ?? 0,
          });
        } else {
          resolve({ savedCount: 0, savedAt: null, sizeKb: 0 });
        }
      };
      req.onerror = () => {
        db.close();
        resolve({ savedCount: 0, savedAt: null, sizeKb: 0 });
      };
    });
  } catch {
    return { savedCount: 0, savedAt: null, sizeKb: 0 };
  }
}

export async function clearOfflineEntries(): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORE_ENTRIES, STORE_META], 'readwrite');
    tx.objectStore(STORE_ENTRIES).clear();
    tx.objectStore(STORE_META).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
