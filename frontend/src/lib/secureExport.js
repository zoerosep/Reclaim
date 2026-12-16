/**
 * Encrypted backup (.reclaim file), using the browser's built-in Web Crypto:
 * PBKDF2(SHA-256, 310k iterations) -> AES-256-GCM, with a random salt and nonce.
 * Everything happens in the browser. The passphrase and the unlocked contents never leave it.
 * This is not an independently audited archival/forensic security system.
 *
 * File layout, version 2 (written now):
 *   "RECLAIM-BACKUP-2\n"            plain text, so the file can be recognised
 *   header JSON + "\n"              algorithm, salt and nonce (no personal content)
 *   ciphertext                      AES-256-GCM; the header is bound to it as additional data,
 *                                   so changing either one makes the file fail to open
 * Unlocked, the ciphertext holds: a 4-byte length, the records as JSON, then the raw bytes of
 * every saved image one after another. Storing images as raw bytes (not text) keeps backups
 * with many screenshots small enough for phones.
 *
 * Version 1 files (one JSON document, images as text) can still be restored.
 */
import { isManualRecord, restoreManualRecord } from './manualRecords.js';
import { ATTACHMENT_LIMITS, restoreAttachments } from './attachments.js';

const ITERATIONS = 310000;
const MAGIC = 'RECLAIM-BACKUP-2\n';
const V1_LIMIT_BYTES = 30 * 1024 * 1024;
// All images the vault can hold, plus room for the records themselves.
const V2_LIMIT_BYTES = ATTACHMENT_LIMITS.vaultBytes + 50 * 1024 * 1024;
const MAX_RECORDS = 1000;
const SAMPLE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes) {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + sliceSize));
  }
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function deriveKey(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}
function requireCrypto() {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error('Encrypted exports require a secure browser context (localhost or HTTPS).');
  }
}
function dataUrlToBlob(uri) {
  if (typeof uri !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/i.test(uri)) {
    throw new Error('Import contains an unsupported image format.');
  }
  const [header, raw] = uri.split(',', 2);
  const type = header.substring(5, header.indexOf(';'));
  return new Blob([base64ToBytes(raw)], { type });
}

/**
 * Package every record, the saved sample images and the images people attached,
 * into one encrypted file.
 */
export async function encryptEvidence(records, password) {
  requireCrypto();
  if (password.length < 12) throw new Error('Use a passphrase at least 12 characters long.');
  const chunks = [];
  let offset = 0;
  async function addBytes(blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const at = offset;
    chunks.push(bytes);
    offset += bytes.byteLength;
    return { offset: at, length: bytes.byteLength };
  }
  const entries = [];
  for (const { imageBlob, attachments, ...meta } of records) {
    const entry = { ...meta };
    if (imageBlob) entry.image = { type: imageBlob.type, ...(await addBytes(imageBlob)) };
    if (attachments?.length) {
      entry.attachments = [];
      for (const { blob, ...info } of attachments) entry.attachments.push({ ...info, ...(await addBytes(blob)) });
    }
    entries.push(entry);
  }
  const manifest = encoder.encode(JSON.stringify({
    format: 'reclaim-evidence', version: 2,
    note: 'Reclaim prototype backup. Not an independently audited evidence system.',
    exported_at: new Date().toISOString(), entries,
  }));
  const plaintext = new Uint8Array(4 + manifest.byteLength + offset);
  new DataView(plaintext.buffer).setUint32(0, manifest.byteLength);
  plaintext.set(manifest, 4);
  let at = 4 + manifest.byteLength;
  for (const bytes of chunks) { plaintext.set(bytes, at); at += bytes.byteLength; }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const header = encoder.encode(JSON.stringify({
    format: 'reclaim-encrypted', version: 2, algorithm: 'AES-256-GCM',
    kdf: 'PBKDF2-SHA256', iterations: ITERATIONS,
    salt: bytesToBase64(salt), iv: bytesToBase64(iv),
  }));
  const key = await deriveKey(password, salt, ITERATIONS);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: header }, key, plaintext);
  plaintext.fill(0);
  return new Blob([encoder.encode(MAGIC), header, encoder.encode('\n'), ciphertext], { type: 'application/octet-stream' });
}

async function isVersion2(file) {
  const start = new Uint8Array(await file.slice(0, MAGIC.length).arrayBuffer());
  return decoder.decode(start) === MAGIC;
}

export async function decryptEvidence(file, password) {
  requireCrypto();
  if (await isVersion2(file)) return decryptVersion2(file, password);
  return decryptVersion1(file, password);
}

async function decryptVersion2(file, password) {
  if (file.size > V2_LIMIT_BYTES) throw new Error('This backup is larger than Reclaim can restore (200 MB).');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const headerStart = MAGIC.length;
  const headerEnd = bytes.indexOf(0x0A, headerStart);
  if (headerEnd < 0 || headerEnd - headerStart > 2048) throw new Error('The selected file is not a valid Reclaim package.');
  const headerBytes = bytes.subarray(headerStart, headerEnd);
  let header;
  try { header = JSON.parse(decoder.decode(headerBytes)); }
  catch { throw new Error('The selected file is not a valid Reclaim package.'); }
  if (header?.format !== 'reclaim-encrypted' || header?.version !== 2 ||
      header?.iterations !== ITERATIONS || header?.algorithm !== 'AES-256-GCM') {
    throw new Error('Unsupported or invalid Reclaim package.');
  }
  let plain;
  try {
    const key = await deriveKey(password, base64ToBytes(header.salt), header.iterations);
    plain = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(header.iv), additionalData: headerBytes }, key, bytes.subarray(headerEnd + 1)
    ));
  } catch {
    throw new Error('Could not decrypt this package. Check the passphrase and file.');
  }
  const badManifest = new Error('This package has an invalid evidence manifest.');
  if (plain.byteLength < 4) throw badManifest;
  const manifestLength = new DataView(plain.buffer, plain.byteOffset).getUint32(0);
  if (manifestLength > plain.byteLength - 4) throw badManifest;
  let data;
  try { data = JSON.parse(decoder.decode(plain.subarray(4, 4 + manifestLength))); }
  catch { throw badManifest; }
  if (data?.format !== 'reclaim-evidence' || data?.version !== 2 || !Array.isArray(data.entries) || data.entries.length > MAX_RECORDS) throw badManifest;
  const files = plain.subarray(4 + manifestLength);
  const slice = part => {
    const start = Number(part?.offset), length = Number(part?.length);
    if (!Number.isInteger(start) || !Number.isInteger(length) || start < 0 || length < 0 || start + length > files.byteLength) throw badManifest;
    return files.slice(start, start + length);
  };

  const records = [];
  for (const { image, attachments, ...meta } of data.entries) {
    if (isManualRecord(meta)) {
      if (attachments != null && !Array.isArray(attachments)) throw badManifest;
      const list = (attachments || []).map(item => ({ ...item, bytes: slice(item) }));
      records.push(restoreManualRecord(meta, await restoreAttachments(list)));
      continue;
    }
    if (!meta.id || !meta.demoOnly || !meta.referenceFileName) throw new Error('Invalid demonstration evidence record.');
    if (!image || !SAMPLE_TYPES.includes(image.type)) throw new Error('Import contains an unsupported image format.');
    records.push({ ...meta, imageBlob: new Blob([slice(image)], { type: image.type }) });
  }
  return records;
}

async function decryptVersion1(file, password) {
  if (file.size > V1_LIMIT_BYTES) throw new Error('The demo import limit is 30 MB.');
  let envelope;
  try { envelope = JSON.parse(await file.text()); }
  catch { throw new Error('The selected file is not a valid Reclaim package.'); }
  if (envelope?.format !== 'reclaim-encrypted-demo' || envelope?.version !== 1 ||
      envelope?.iterations !== ITERATIONS || envelope?.algorithm !== 'AES-256-GCM') {
    throw new Error('Unsupported or invalid Reclaim package.');
  }
  let data;
  try {
    const key = await deriveKey(password, base64ToBytes(envelope.salt), envelope.iterations);
    data = JSON.parse(decoder.decode(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: base64ToBytes(envelope.iv) }, key, base64ToBytes(envelope.ciphertext)
    )));
  } catch {
    throw new Error('Could not decrypt this package. Check the passphrase and file.');
  }
  if (data?.format !== 'reclaim-demo-evidence' || data?.version !== 1 || !Array.isArray(data.entries) || data.entries.length > 100) {
    throw new Error('This package has an invalid evidence manifest.');
  }
  return data.entries.map(({ imageDataUrl, ...meta }) => {
    // Version 1 hand-added records were text only.
    if (isManualRecord(meta)) return restoreManualRecord(meta);
    if (!meta.id || !meta.demoOnly || !meta.referenceFileName) throw new Error('Invalid demonstration evidence record.');
    return { ...meta, imageBlob: dataUrlToBlob(imageDataUrl) };
  });
}

export function downloadBlob(blob, name) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
