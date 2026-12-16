/**
 * Screenshots and image files a person attaches to a record they add by hand.
 *
 * Files are read in the browser and kept in the vault on this device (IndexedDB).
 * They are never sent to the Reclaim server or anywhere else. Like the rest of the vault,
 * they are NOT encrypted inside the browser; the downloaded .reclaim backup is.
 *
 * The file type is worked out from the file's first bytes, not from its name, so a
 * renamed file cannot pretend to be an image. SVG is not accepted (it can hold code),
 * and neither are PDFs or videos.
 */

export const ATTACHMENT_LIMITS = {
  perRecord: 10,
  fileBytes: 20 * 1024 * 1024, // 20 MB a file
  vaultBytes: 150 * 1024 * 1024, // 150 MB of images across the whole vault, so backups stay manageable
  nameLength: 120,
};

/** Image types people commonly have: screenshots, phone photos and downloaded pictures. */
export const IMAGE_TYPES = {
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
  'image/webp': 'WebP',
  'image/gif': 'GIF',
  'image/avif': 'AVIF',
  'image/bmp': 'BMP',
  'image/tiff': 'TIFF',
  'image/heic': 'HEIC',
  'image/heif': 'HEIF',
};

/** For the file picker. Extensions help phones and computers that don't label HEIC files. */
export const ACCEPT_IMAGES = [...Object.keys(IMAGE_TYPES), '.png', '.jpg', '.jpeg', '.webp', '.gif', '.avif', '.bmp', '.tif', '.tiff', '.heic', '.heif'].join(',');

/** Some browsers cannot draw these, so the vault offers "Save a copy" instead of a preview. */
export const MAY_NOT_PREVIEW = new Set(['image/tiff', 'image/heic', 'image/heif']);

/** Readable error that names the form field it belongs to (always the file picker here). */
function fileError(message) {
  const error = new Error(message);
  error.fields = ['files'];
  return error;
}

const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

/**
 * Work out an image type from a file's first bytes. Returns a type from IMAGE_TYPES, or null.
 * Needs at least the first 32 bytes.
 */
export function detectImageType(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
  if (bytes[0] === 0x89 && ascii(bytes, 1, 3) === 'PNG' && bytes[4] === 0x0D && bytes[5] === 0x0A && bytes[6] === 0x1A && bytes[7] === 0x0A) return 'image/png';
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
  if (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a') return 'image/gif';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  // BMP: "BM", then a header size that only real bitmap files use.
  if (ascii(bytes, 0, 2) === 'BM' && bytes.length >= 18 && [12, 40, 52, 56, 64, 108, 124].includes(bytes[14] | (bytes[15] << 8) | (bytes[16] << 16) | (bytes[17] << 24))) return 'image/bmp';
  if ((ascii(bytes, 0, 2) === 'II' && bytes[2] === 42 && bytes[3] === 0) || (ascii(bytes, 0, 2) === 'MM' && bytes[2] === 0 && bytes[3] === 42)) return 'image/tiff';
  // AVIF, HEIC and HEIF share one container format: a "ftyp" box naming the brands inside.
  if (ascii(bytes, 4, 4) === 'ftyp') {
    const boxSize = Math.min(((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0, bytes.length);
    const brands = [ascii(bytes, 8, 4)];
    for (let i = 16; i + 4 <= boxSize; i += 4) brands.push(ascii(bytes, i, 4));
    if (brands.some(b => b === 'avif' || b === 'avis')) return 'image/avif';
    if (brands.some(b => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs'].includes(b))) return 'image/heic';
    if (brands.some(b => b === 'mif1' || b === 'msf1')) return 'image/heif';
  }
  return null;
}

export async function sha256Hex(data) {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

/** A file name without folders or control characters, short enough to show. */
export function cleanFileName(name, fallback = 'image') {
  const base = String(name ?? '').split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return (base || fallback).slice(0, ATTACHMENT_LIMITS.nameLength);
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

/** Total size of every attachment saved in the vault. */
export const vaultAttachmentBytes = records => records.reduce((sum, record) => sum + (record.attachments || []).reduce((s, a) => s + (a.size || 0), 0), 0);

/**
 * Check chosen files and turn them into attachments (a fingerprint, the date and the file itself).
 * `existing` is what the record already has; `vaultBytes` is what the whole vault already holds.
 * Throws a readable Error that names the file picker if any file cannot be added.
 */
export async function buildAttachments(files, { existing = [], vaultBytes = 0, now = new Date().toISOString(), newId = () => crypto.randomUUID() } = {}) {
  const list = Array.from(files || []);
  if (!list.length) return [];
  if (existing.length + list.length > ATTACHMENT_LIMITS.perRecord) {
    throw fileError(`A record can hold up to ${ATTACHMENT_LIMITS.perRecord} images. Remove some, or add them to a new record.`);
  }
  let total = vaultBytes;
  const built = [];
  for (const file of list) {
    const name = cleanFileName(file.name);
    if (file.size > ATTACHMENT_LIMITS.fileBytes) throw fileError(`“${name}” is larger than 20 MB, so it can’t be added.`);
    if (file.size === 0) throw fileError(`“${name}” is empty, so it can’t be added.`);
    total += file.size;
    if (total > ATTACHMENT_LIMITS.vaultBytes) throw fileError('The vault can hold up to 150 MB of images in total. Download a backup, then remove some images to make room.');
    const buffer = await file.arrayBuffer();
    const type = detectImageType(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 64)));
    if (!type) throw fileError(`“${name}” isn’t an image type Reclaim can keep. Use PNG, JPEG, WebP, GIF, AVIF, BMP, TIFF or HEIC.`);
    built.push({
      id: newId(), name, type, size: buffer.byteLength,
      sha256: await sha256Hex(buffer), addedAt: now,
      blob: new Blob([buffer], { type }),
    });
  }
  return built;
}

/**
 * Check attachments that came out of a backup file. Each file must still be an image,
 * within the limits, and match the fingerprint saved with it.
 */
export async function restoreAttachments(list) {
  const invalid = new Error('This backup contains an image that cannot be read.');
  if (!Array.isArray(list) || list.length > ATTACHMENT_LIMITS.perRecord) throw invalid;
  const restored = [];
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || !item.id || item.id.length > 100 || !(item.bytes instanceof Uint8Array)) throw invalid;
    if (item.bytes.byteLength === 0 || item.bytes.byteLength > ATTACHMENT_LIMITS.fileBytes) throw invalid;
    const type = detectImageType(item.bytes.subarray(0, 64));
    if (!type || type !== item.type) throw invalid;
    const sha256 = await sha256Hex(item.bytes);
    if (sha256 !== item.sha256) throw new Error('An image in this backup does not match its saved fingerprint, so the backup was not restored.');
    const addedAt = typeof item.addedAt === 'string' ? Date.parse(item.addedAt) : NaN;
    restored.push({
      id: item.id, name: cleanFileName(item.name), type, size: item.bytes.byteLength, sha256,
      addedAt: Number.isNaN(addedAt) ? null : new Date(addedAt).toISOString(),
      blob: new Blob([item.bytes], { type }),
    });
  }
  return restored;
}
