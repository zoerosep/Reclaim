import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toStored, fromStored } from '../src/lib/evidenceVault.js';

// Safari can't store Blobs in IndexedDB in private windows, so the vault stores bytes.
test('records are stored with bytes, not Blobs, and come back with Blobs', async () => {
  const record = {
    id: 'r1', imageBlob: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }),
    attachments: [{ id: 'a1', name: 'shot.jpg', type: 'image/jpeg', size: 2, blob: new Blob([new Uint8Array([9, 8])], { type: 'image/jpeg' }) }],
  };
  const stored = await toStored(record);
  assert.equal(stored.imageBlob, null);
  assert.ok(stored.imageBytes.data instanceof ArrayBuffer);
  assert.ok(stored.attachments[0].bytes instanceof ArrayBuffer);
  assert.equal(stored.attachments[0].blob, undefined);
  assert.ok(record.imageBlob instanceof Blob, 'the original record is not changed');

  const back = fromStored(stored);
  assert.equal(back.imageBytes, undefined);
  assert.equal(back.imageBlob.type, 'image/png');
  assert.deepEqual([...new Uint8Array(await back.imageBlob.arrayBuffer())], [1, 2, 3]);
  assert.equal(back.attachments[0].blob.type, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(await back.attachments[0].blob.arrayBuffer())], [9, 8]);
  assert.equal(back.attachments[0].bytes, undefined);
});

test('records saved earlier with real Blobs are read as they are', () => {
  const blob = new Blob(['x'], { type: 'image/png' });
  const old = { id: 'r2', imageBlob: blob, attachments: [{ id: 'a', type: 'image/png', blob }] };
  const back = fromStored(old);
  assert.equal(back.imageBlob, blob);
  assert.equal(back.attachments[0].blob, blob);
});

test('text-only records pass through unchanged', async () => {
  const record = { id: 'r3', imageBlob: null, attachments: [], notes: 'hi' };
  assert.deepEqual(fromStored(await toStored(record)), record);
});
