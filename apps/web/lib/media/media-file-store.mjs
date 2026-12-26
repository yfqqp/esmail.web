const DATABASE_NAME = "qamariya-media-files";
const DATABASE_VERSION = 1;
const STORE_NAME = "originals";

function openDatabase() {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("IndexedDB is unavailable."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) database.createObjectStore(STORE_NAME, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open the media file store."));
    request.onblocked = () => reject(new Error("The media file store upgrade is blocked."));
  });
}

function runTransaction(mode, operation) {
  return openDatabase().then((database) => new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let result;
    try { result = operation(store); } catch (error) { database.close(); reject(error); return; }
    transaction.oncomplete = () => { database.close(); resolve(result); };
    transaction.onerror = () => { database.close(); reject(transaction.error || new Error("Media file storage failed.")); };
    transaction.onabort = () => { database.close(); reject(transaction.error || new Error("Media file storage was aborted.")); };
  }));
}

/** Persist original File/Blob bytes separately from the portable metadata workspace. */
export function saveMediaFiles(entries) {
  if (!Array.isArray(entries) || entries.some((entry) => !entry || typeof entry.id !== "string" || !entry.id || !(entry.file instanceof Blob))) {
    return Promise.reject(new TypeError("Media file entries require a stable ID and Blob."));
  }
  return runTransaction("readwrite", (store) => {
    entries.forEach(({ id, file }) => store.put({
      id, file, name: typeof file.name === "string" ? file.name : "",
      mimeType: file.type || "", sizeBytes: file.size,
      lastModified: Number.isSafeInteger(file.lastModified) ? file.lastModified : 0
    }));
  });
}

/** Load only the requested files; absent blobs are returned as missing rather than fabricated. */
export async function loadMediaFiles(ids) {
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id)) throw new TypeError("Media file IDs must be non-empty strings.");
  if (!ids.length) return new Map();
  return runTransaction("readonly", (store) => {
    const records = new Map();
    return new Promise((resolve, reject) => {
      let remaining = ids.length;
      ids.forEach((id) => {
        const request = store.get(id);
        request.onsuccess = () => {
          if (request.result?.file instanceof Blob) records.set(id, request.result.file);
          remaining -= 1;
          if (remaining === 0) resolve(records);
        };
        request.onerror = () => reject(request.error || new Error("Could not restore a media file."));
      });
    });
  });
}

export function removeMediaFiles(ids) {
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id)) return Promise.reject(new TypeError("Media file IDs must be non-empty strings."));
  return runTransaction("readwrite", (store) => ids.forEach((id) => store.delete(id)));
}

export function clearMediaFiles() {
  return runTransaction("readwrite", (store) => store.clear());
}
