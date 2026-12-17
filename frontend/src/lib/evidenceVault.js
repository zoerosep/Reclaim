/**
 * Hackathon demo vault. IndexedDB stores selected safe demo reference images and
 * metadata, plus records a person adds by hand (web address, date, notes, and any
 * images they attach). IndexedDB is NOT encrypted at rest: anyone who can open this
 * browser can see what is saved. No network requests are made by this module.
 *
 * Images are stored as raw bytes (ArrayBuffer), not as Blobs. Safari, and other
 * WebKit browsers, refuse to store Blobs in IndexedDB in private windows ("Error
 * preparing Blob/File data to be stored in object store"), while bytes work in
 * every browser. The rest of the app still sees Blobs: they are rebuilt on reading.
 * Records saved earlier with real Blobs are read as they are.
 */
const DB_NAME = 'reclaim-demo-vault-v1';
const STORE = 'evidence';
const VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, VERSION);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open local evidence storage.'));
  });
}

async function transact(mode, operation) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = operation(tx.objectStore(STORE));
      let output;
      request.onsuccess = () => { output = request.result; };
      request.onerror = () => reject(request.error || new Error('Local database request failed.'));
      tx.oncomplete = () => resolve(output);
      tx.onerror = () => reject(tx.error || new Error('Local database transaction failed.'));
      tx.onabort = () => reject(tx.error || new Error('Local database transaction aborted.'));
    });
  } finally {
    db.close();
  }
}

/** Turn a record's Blobs into stored bytes. */
export async function toStored(record) {
  const stored = { ...record };
  if (record.imageBlob instanceof Blob) {
    stored.imageBlob = null;
    stored.imageBytes = { type: record.imageBlob.type, data: await record.imageBlob.arrayBuffer() };
  }
  if (Array.isArray(record.attachments)) {
    stored.attachments = await Promise.all(record.attachments.map(async ({ blob, ...attachment }) =>
      blob instanceof Blob ? { ...attachment, bytes: await blob.arrayBuffer() } : { ...attachment, blob }));
  }
  return stored;
}

/** Turn stored bytes back into Blobs, so the app always gets the same shape. */
export function fromStored(stored) {
  const { imageBytes, ...record } = stored;
  if (imageBytes?.data) record.imageBlob = new Blob([imageBytes.data], { type: imageBytes.type });
  if (Array.isArray(record.attachments)) {
    record.attachments = record.attachments.map(({ bytes, ...attachment }) =>
      bytes ? { ...attachment, blob: new Blob([bytes], { type: attachment.type }) } : attachment);
  }
  return record;
}

export const allEvidence = async () => (await transact('readonly', store => store.getAll())).map(fromStored);
export async function saveEvidence(record) {
  const stored = await toStored(record); // before the transaction: IndexedDB transactions can't wait for this
  return transact('readwrite', store => store.put(stored));
}
export const deleteEvidence = id => transact('readwrite', store => store.delete(id));
export const clearEvidence = () => transact('readwrite', store => store.clear());

/** Replace records in one transaction so importing a backup is atomic. */
export async function replaceEvidence(records) {
  const stored = await Promise.all(records.map(toStored));
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      const store = tx.objectStore(STORE);
      store.clear();
      for (const record of stored) store.put(record);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || new Error('Import failed.'));
      tx.onabort = () => reject(tx.error || new Error('Import was aborted.'));
    });
  } finally {
    db.close();
  }
}
