import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import jsQR from 'jsqr';
import { qrPayload, qrSVG } from '../src/qr.ts';
import { styledQROptions } from '../src/qr-style.ts';

const content = {
  preset: 'text',
  text: 'Pocket Tools',
  ssid: '',
  password: '',
  security: 'WPA',
  hidden: false,
  email: '',
  subject: '',
  body: '',
  phone: '',
};
const design = {
  size: 512,
  margin: 4,
  correction: 'M',
  foreground: '#000000',
  background: '#ffffff',
  logo: '',
};

test('QR styling preserves payloads and readable quiet zones and rejects unsafe gradients', async () => {
  const options = await styledQROptions(content, {
    ...design,
    dots: 'rounded',
    cornersSquare: 'dot',
    cornersDot: 'dot',
    gradient: 'linear',
    gradientColor: '#1245a7',
  });
  assert.equal(options.data, qrPayload(content));
  assert.equal(options.dotsOptions.type, 'rounded');
  assert.equal(options.cornersSquareOptions.type, 'dot');
  assert.deepEqual(options.dotsOptions.gradient.colorStops, [
    { offset: 0, color: '#000000' },
    { offset: 1, color: '#1245a7' },
  ]);
  assert.ok(options.margin >= 4 * 3);
  const unicode = await styledQROptions(
    { ...content, text: 'Pocket Tools 日本語 😀' },
    design,
  );
  assert.equal(
    new TextDecoder().decode(
      Uint8Array.from(unicode.data, (char) => char.charCodeAt(0)),
    ),
    'Pocket Tools 日本語 😀',
  );
  await assert.rejects(
    styledQROptions(content, {
      ...design,
      gradient: 'linear',
      gradientColor: '#ffffff',
    }),
    /contrast/,
  );
  await assert.rejects(
    styledQROptions(content, { ...design, dots: 'unknown' }),
    /supported/,
  );
});

test('QR presets preserve and escape payloads without opening destinations', () => {
  assert.equal(
    qrPayload({
      ...content,
      preset: 'wifi',
      ssid: 'a;:,"\\b',
      password: 'p;\\q',
      hidden: true,
    }),
    'WIFI:T:WPA;S:a\\;\\:\\,\\"\\\\b;P:p\\;\\\\q;H:true;;',
  );
  assert.equal(
    qrPayload({
      ...content,
      preset: 'wifi',
      ssid: 'Cafe',
      security: 'nopass',
      password: 'ignored',
    }),
    'WIFI:T:nopass;S:Cafe;P:;H:false;;',
  );
  assert.equal(
    qrPayload({
      ...content,
      preset: 'email',
      email: 'me@example.com',
      subject: 'A&B?',
      body: 'Hi\nthere',
    }),
    'mailto:me@example.com?subject=A%26B%3F&body=Hi%0Athere',
  );
  assert.equal(
    qrPayload({ ...content, preset: 'phone', phone: '+1 (202) 555-0100' }),
    'tel:+12025550100',
  );
  assert.equal(
    qrPayload({
      ...content,
      preset: 'url',
      text: 'https://example.com/hello world',
    }),
    'https://example.com/hello%20world',
  );
  for (const invalid of [
    { preset: 'url', text: 'javascript:alert(1)' },
    { preset: 'url', text: 'https://user:password@example.com' },
    { preset: 'wifi', ssid: 'Home' },
    { preset: 'phone', phone: '++123' },
    { text: '😀'.repeat(501) },
  ])
    assert.throws(() => qrPayload({ ...content, ...invalid }));
});

test('QR output rejects unreadable colors, quiet zones, density, and unsafe logos', async () => {
  for (const invalid of [
    { foreground: '#ffffff', background: '#000000' },
    { foreground: '#888888' },
    { margin: 3 },
    { size: 127 },
    { size: 128, margin: 16 },
    { logo: 'https://example.com/logo.png', correction: 'H' },
    { logo: 'data:image/png;base64,AQ==', correction: 'M' },
  ])
    await assert.rejects(qrSVG(content, { ...design, ...invalid }));
});

test('designed SVGs decode to every preset including colors and an embedded logo', async () => {
  const logo = await sharp({
    create: { width: 40, height: 40, channels: 4, background: '#2369e7' },
  })
    .png()
    .toBuffer();
  for (const input of [
    content,
    { ...content, preset: 'url', text: 'https://example.com/?q=hello' },
    {
      ...content,
      preset: 'wifi',
      ssid: 'Home;Network',
      password: 'secret:123',
      hidden: true,
    },
    {
      ...content,
      preset: 'email',
      email: 'me@example.com',
      subject: 'Hello & welcome',
    },
    { ...content, preset: 'phone', phone: '+44 20 1234 5678' },
  ]) {
    const { svg, payload } = await qrSVG(input, {
      ...design,
      foreground: '#1245a7',
      correction: 'H',
      logo: `data:image/png;base64,${logo.toString('base64')}`,
    });
    const { data, info } = await sharp(Buffer.from(svg))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const decoded = jsQR(new Uint8ClampedArray(data), info.width, info.height);
    assert.equal(decoded?.data, payload);
  }
});
