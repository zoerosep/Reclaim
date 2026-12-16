import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ATTACHMENT_LIMITS, buildAttachments, cleanFileName, detectImageType, restoreAttachments, sha256Hex } from '../src/lib/attachments.js';
import { buildManualRecord, manualSummary } from '../src/lib/manualRecords.js';
import { encryptEvidence, decryptEvidence } from '../src/lib/secureExport.js';

// Runs without npm install: node --test frontend/tests/*.test.js
// Tiny but real file headers for each image type (no real photos are used in tests).
const pad = (head, size = 64) => { const bytes = new Uint8Array(size); bytes.set(head); return bytes; };
const ascii = text => Array.from(text, c => c.charCodeAt(0));
const SAMPLES = {
  'image/png': pad([0x89, ...ascii('PNG'), 0x0D, 0x0A, 0x1A, 0x0A]),
  'image/jpeg': pad([0xFF, 0xD8, 0xFF, 0xE0]),
  'image/gif': pad(ascii('GIF89a')),
  'image/webp': pad([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')]),
  'image/bmp': pad([...ascii('BM'), 0, 0, 0, 0, 0, 0, 0, 0, 54, 0, 0, 0, 40, 0, 0, 0]),
  'image/tiff': pad([...ascii('II'), 42, 0]),
  'image/avif': pad([0, 0, 0, 24, ...ascii('ftypavif'), 0, 0, 0, 0, ...ascii('mif1miaf')]),
  'image/heic': pad([0, 0, 0, 24, ...ascii('ftypheic'), 0, 0, 0, 0, ...ascii('mif1heic')]),
  'image/heif': pad([0, 0, 0, 20, ...ascii('ftypmif1'), 0, 0, 0, 0, ...ascii('mif1')]),
};
const file = (name, bytes) => new File([bytes], name);
let n = 0;
const ids = () => `att-${++n}`;

test('every standard image type is recognised from its first bytes', () => {
  for (const [type, bytes] of Object.entries(SAMPLES)) assert.equal(detectImageType(bytes), type, type);
});

test('PDFs, SVGs, videos, text and renamed files are refused', async () => {
  assert.equal(detectImageType(pad(ascii('%PDF-1.7'))), null);
  assert.equal(detectImageType(pad(ascii('<svg xmlns="http://www.w3.org/2000/svg">'))), null);
  assert.equal(detectImageType(pad([0, 0, 0, 24, ...ascii('ftypmp42'), 0, 0, 0, 0, ...ascii('isommp42')])), null);
  assert.equal(detectImageType(pad(ascii('BM is not a bitmap'))), null);
  await assert.rejects(() => buildAttachments([file('screenshot.png', pad(ascii('%PDF-1.7')))], { newId: ids }), err => /isn’t an image type/.test(err.message) && err.fields[0] === 'files');
});

test('chosen images get a type, size, date and matching fingerprint', async () => {
  const [att] = await buildAttachments([file('C:\\Users\\me\\Pictures\\shot 1.png', SAMPLES['image/png'])], { now: '2026-12-16T18:00:00.000Z', newId: ids });
  assert.equal(att.name, 'shot 1.png');
  assert.equal(att.type, 'image/png');
  assert.equal(att.size, 64);
  assert.equal(att.addedAt, '2026-12-16T18:00:00.000Z');
  assert.equal(att.sha256, await sha256Hex(SAMPLES['image/png']));
  assert.equal(att.blob.type, 'image/png');
});

test('limits: images per record, file size and the vault total', async () => {
  const ten = Array.from({ length: ATTACHMENT_LIMITS.perRecord }, (_, i) => file(`${i}.png`, SAMPLES['image/png']));
  assert.equal((await buildAttachments(ten, { newId: ids })).length, 10);
  await assert.rejects(() => buildAttachments([...ten, file('11.png', SAMPLES['image/png'])], { newId: ids }), /up to 10 images/);
  const big = { name: 'huge.png', size: ATTACHMENT_LIMITS.fileBytes + 1, arrayBuffer: async () => new ArrayBuffer(0) };
  await assert.rejects(() => buildAttachments([big], { newId: ids }), /larger than 20 MB/);
  await assert.rejects(() => buildAttachments([file('a.png', SAMPLES['image/png'])], { vaultBytes: ATTACHMENT_LIMITS.vaultBytes, newId: ids }), /150 MB/);
  assert.equal(cleanFileName('\u0000\u0007'), 'image');
});

test('a hand-added record can hold images only, and its summary lists them', async () => {
  const attachments = await buildAttachments([file('post.jpg', SAMPLES['image/jpeg'])], { newId: ids });
  assert.throws(() => buildManualRecord({ site: 'reddit' }, { id: 'm0', now: '2026-12-16T18:00:00.000Z' }), /web address, a note or an image/);
  const record = buildManualRecord({ site: 'reddit' }, { id: 'm1', now: '2026-12-16T18:00:00.000Z', attachments });
  assert.equal(record.attachments.length, 1);
  assert.equal(record.imageBlob, null);
  assert.match(manualSummary(record), /Screenshots kept in Reclaim: post\.jpg/);
});

test('a backup with images restores them, with every fingerprint checked', async () => {
  const attachments = await buildAttachments(Object.entries(SAMPLES).slice(0, 4).map(([type, bytes], i) => file(`shot-${i}`, bytes)), { newId: ids });
  const manual = buildManualRecord({ site: 'other', siteName: 'A forum', url: 'example.com/thread', notes: 'Two screenshots' }, { id: 'm2', now: '2026-12-16T18:00:00.000Z', attachments });
  const sample = { id: 'demo-1', demoOnly: true, referenceFileName: 'garden-original.png', discoveredAt: '2026-12-16T17:00:00Z', sourcePlatform: 'Local sample catalog', matchingMethods: ['sha256'], imageBlob: new Blob([SAMPLES['image/png']], { type: 'image/png' }) };
  const backup = await encryptEvidence([manual, sample], 'a-long-demo-passphrase');
  const raw = new Uint8Array(await backup.arrayBuffer());
  assert.equal(new TextDecoder().decode(raw.subarray(0, 17)), 'RECLAIM-BACKUP-2\n');
  assert.ok(!new TextDecoder().decode(raw).includes('A forum'), 'record contents are not readable in the file');
  const [back, demo] = await decryptEvidence(backup, 'a-long-demo-passphrase');
  assert.equal(back.attachments.length, 4);
  for (const [i, att] of back.attachments.entries()) {
    assert.equal(att.sha256, attachments[i].sha256);
    assert.equal(att.type, attachments[i].type);
    assert.deepEqual(new Uint8Array(await att.blob.arrayBuffer()), new Uint8Array(await attachments[i].blob.arrayBuffer()));
  }
  assert.equal(back.sourceUrl, 'https://example.com/thread');
  assert.equal(demo.imageBlob.type, 'image/png');
});

test('a changed byte anywhere in the backup stops it from opening', async () => {
  const attachments = await buildAttachments([file('a.png', SAMPLES['image/png'])], { newId: ids });
  const backup = await encryptEvidence([buildManualRecord({ site: 'x' }, { id: 'm3', now: '2026-12-16T18:00:00.000Z', attachments })], 'a-long-demo-passphrase');
  const bytes = new Uint8Array(await backup.arrayBuffer());
  for (const at of [bytes.indexOf(0x22) + 3, bytes.length - 5]) { // inside the header, and inside the encrypted part
    const tampered = bytes.slice(); tampered[at] ^= 1;
    await assert.rejects(() => decryptEvidence(new Blob([tampered]), 'a-long-demo-passphrase'), /not a valid|Could not decrypt|Unsupported/);
  }
  await assert.rejects(() => decryptEvidence(backup, 'the-wrong-passphrase'), /Could not decrypt/);
});

test('an image whose fingerprint does not match is refused', async () => {
  await assert.rejects(() => restoreAttachments([{ id: 'x', name: 'a.png', type: 'image/png', sha256: '0'.repeat(64), bytes: SAMPLES['image/png'] }]), /does not match its saved fingerprint/);
  const pngHash = await sha256Hex(SAMPLES['image/png']);
  await assert.rejects(() => restoreAttachments([{ id: 'x', name: 'a.png', type: 'image/jpeg', sha256: pngHash, bytes: SAMPLES['image/png'] }]), /cannot be read/);
});

test('backups made before images existed still restore', async () => {
  const old = new Blob([readFileSync(new URL('./fixtures/legacy-backup-v1.json', import.meta.url))]);
  const [manual, demo] = await decryptEvidence(old, 'a-long-demo-passphrase');
  assert.equal(manual.recordType, 'manual');
  assert.equal(manual.notes, 'Saved before attachments existed.');
  assert.deepEqual(manual.attachments, []);
  assert.equal(await demo.imageBlob.text(), 'harmless-demo');
});
