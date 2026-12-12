import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePages, transformText } from '../src/utils.ts';

test('page ranges preserve requested order and remove duplicates', () => {
  assert.deepEqual(parsePages('3-5, 1, 3', 5), [2, 3, 4, 0]);
});
test('invalid and out-of-bounds page ranges fail explicitly', () => {
  for (const value of ['', '0', '2-1', '1-6', 'abc', '1.2', '1,']) assert.throws(() => parsePages(value, 5));
});
test('Base64 round trips Unicode and rejects invalid inputs', () => {
  const text = 'Hello 👋 café 日本語';
  assert.equal(transformText('base64', transformText('base64', text), 'decode'), text);
  assert.throws(() => transformText('base64', '!!!', 'decode'));
  assert.throws(() => transformText('base64', '/w==', 'decode'));
});
test('JSON formatting validates input', () => {
  assert.equal(transformText('json-formatter', '{"a":1}'), '{\n  "a": 1\n}');
  assert.throws(() => transformText('json-formatter', '{'));
});
test('word count handles empty text, whitespace, and Unicode characters', () => {
  assert.equal(transformText('word-counter', ''), '0 words\n0 characters\n0 lines\n~0 min reading time');
  assert.match(transformText('word-counter', 'Hello 👋\nworld'), /^3 words\n13 characters\n2 lines/);
});
test('URL encoding round trips and rejects malformed escapes', () => {
  const text = 'hello & café?';
  assert.equal(transformText('url-encoder', transformText('url-encoder', text), 'decode'), text);
  assert.throws(() => transformText('url-encoder', '%GG', 'decode'));
});
