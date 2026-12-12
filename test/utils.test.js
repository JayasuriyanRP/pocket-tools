import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  cropRectangle,
  parsePages,
  transformText,
  validateTrim,
} from '../src/utils.ts';

test('page ranges preserve requested order and remove duplicates', () => {
  assert.deepEqual(parsePages('3-5, 1, 3', 5), [2, 3, 4, 0]);
});
test('invalid and out-of-bounds page ranges fail explicitly', () => {
  for (const value of ['', '0', '2-1', '1-6', 'abc', '1.2', '1,'])
    assert.throws(() => parsePages(value, 5));
});
test('Base64 round trips Unicode and rejects invalid inputs', () => {
  const text = 'Hello 👋 café 日本語';
  assert.equal(
    transformText('base64', transformText('base64', text), 'decode'),
    text,
  );
  assert.throws(() => transformText('base64', '!!!', 'decode'));
  assert.throws(() => transformText('base64', '/w==', 'decode'));
});
test('JSON formatting validates input', () => {
  assert.equal(transformText('json-formatter', '{"a":1}'), '{\n  "a": 1\n}');
  assert.throws(() => transformText('json-formatter', '{'));
});
test('word count handles empty text, whitespace, and Unicode characters', () => {
  assert.equal(
    transformText('word-counter', ''),
    '0 words\n0 characters\n0 lines\n~0 min reading time',
  );
  assert.match(
    transformText('word-counter', 'Hello 👋\nworld'),
    /^3 words\n13 characters\n2 lines/,
  );
});
test('URL encoding round trips and rejects malformed escapes', () => {
  const text = 'hello & café?';
  assert.equal(
    transformText('url-encoder', transformText('url-encoder', text), 'decode'),
    text,
  );
  assert.throws(() => transformText('url-encoder', '%GG', 'decode'));
});

test('case conversion supports Unicode and preserves whitespace', () => {
  assert.equal(
    transformText('text-case', 'hello café\nworld', 'upper'),
    'HELLO CAFÉ\nWORLD',
  );
  assert.equal(
    transformText('text-case', 'HELLO WORLD', 'lower'),
    'hello world',
  );
  assert.equal(
    transformText('text-case', 'éCOLE hello-world', 'title'),
    'École Hello-World',
  );
  assert.throws(() => transformText('text-case', 'hello', 'invalid'));
});
test('duplicate removal keeps first occurrences and supports case-insensitive comparison', () => {
  assert.equal(
    transformText('duplicate-lines', 'A\r\nB\r\nA\r\nb', 'exact'),
    'A\nB\nb',
  );
  assert.equal(
    transformText('duplicate-lines', 'A\nB\na\nb', 'ignore-case'),
    'A\nB',
  );
  assert.equal(transformText('duplicate-lines', ' A\nA\n A\n\n'), ' A\nA\n');
});
test('crop percentages map to exact pixels and reject invalid rectangles', () => {
  assert.deepEqual(cropRectangle(640, 320, [25, 25, 50, 50]), {
    x: 160,
    y: 80,
    width: 320,
    height: 160,
  });
  for (const values of [
    [-1, 0, 50, 50],
    [75, 0, 50, 50],
    [0, 0, 0, 100],
    ['', 0, 50, 50],
    ['abc', 0, 50, 50],
  ])
    assert.throws(() => cropRectangle(640, 320, values));
  assert.throws(() => cropRectangle(1, 1, [0, 0, 10, 10]));
});
test('trim validation accepts fractional times and rejects empty or out-of-duration intervals', () => {
  assert.deepEqual(validateTrim('0.25', '1.75', 2), {
    start: 0.25,
    duration: 1.5,
  });
  for (const [start, end] of [
    ['', '1'],
    ['-1', '2'],
    ['1', '1'],
    ['2', '1'],
    ['0', 'Infinity'],
    ['0', '2.1'],
  ])
    assert.throws(() => validateTrim(start, end, 2));
});
