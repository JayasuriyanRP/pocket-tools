import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveKey, newSalt, open, seal } from '../src/sync-crypto.ts';

test('sealed data round-trips only with the right passphrase', async () => {
  const salt = newSalt();
  const key = await deriveKey('correct horse', salt);
  const sealed = await seal(key, '{"hello":"world"}');
  assert.ok(!sealed.ct.includes('hello'));
  assert.equal(await open(key, sealed), '{"hello":"world"}');
  const wrong = await deriveKey('wrong horse', salt);
  await assert.rejects(open(wrong, sealed), /Wrong passphrase/);
});
