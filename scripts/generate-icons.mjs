import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const tokens = await readFile(
  new URL('../src/tokens.css', import.meta.url),
  'utf8',
);
function color(name) {
  const value = tokens.match(
    new RegExp(`--${name}:\\s*(#[\\da-f]+);`, 'i'),
  )?.[1];
  if (!value) throw new Error(`Missing hexadecimal icon color token: ${name}`);
  return value;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="${color('accent')}"/>
  <g fill="none" stroke="${color('on-accent')}" stroke-linecap="round" stroke-linejoin="round">
    <path d="M13 16H51V34C51 44 42 51 32 55C22 51 13 44 13 34Z" stroke-width="3"/>
    <path d="M23 27L29 33L23 39M35 39H42" stroke-width="4"/>
  </g>
</svg>
`;
const directory = new URL('../public/icons/', import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL('pocket-tools.svg', directory), svg);

const [favicon] = await Promise.all(
  [
    [32, 'favicon-32.png'],
    [180, 'apple-touch-icon.png'],
    [512, 'pocket-tools-512.png'],
  ].map(async ([size, filename]) => {
    const png = await sharp(Buffer.from(svg))
      .resize(size, size)
      .png()
      .toBuffer();
    await writeFile(new URL(filename, directory), png);
    return png;
  }),
);

// ICO directory entry followed by its embedded 32-pixel PNG.
const header = Buffer.alloc(22);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);
header[6] = 32;
header[7] = 32;
header.writeUInt16LE(1, 10);
header.writeUInt16LE(32, 12);
header.writeUInt32LE(favicon.length, 14);
header.writeUInt32LE(header.length, 18);
await writeFile(
  new URL('favicon.ico', directory),
  Buffer.concat([header, favicon]),
);
