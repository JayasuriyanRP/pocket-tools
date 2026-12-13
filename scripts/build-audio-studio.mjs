import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import JSZip from 'jszip';

const revision = '43369a73bcbddb8baad7ca29d68956a9280e1e7b';
const repository = resolve('.cache', 'audio-studio');
const source = resolve(repository, 'src', 'audio-studio');
const destination = resolve('public', 'audio-studio');
const patch = resolve('scripts', 'audio-studio.patch');
const marker = resolve(destination, '.pocket-build-id');
const fingerprint = createHash('sha256')
  .update(await readFile(new URL(import.meta.url)))
  .update(await readFile(patch))
  .digest('hex');

if (
  existsSync(resolve(destination, 'index.html')) &&
  existsSync(resolve(destination, 'source.zip')) &&
  existsSync(marker) &&
  (await readFile(marker, 'utf8')) === fingerprint
) {
  console.log('Using the matching self-hosted Audio Studio build.');
} else {
  const environment = Object.fromEntries(
    [
      'PATH',
      'Path',
      'SystemRoot',
      'SYSTEMROOT',
      'ComSpec',
      'COMSPEC',
      'HOME',
      'USERPROFILE',
      'TEMP',
      'TMP',
      'APPDATA',
      'LOCALAPPDATA',
      'CI',
      'PATHEXT',
    ]
      .filter((key) => process.env[key] !== undefined)
      .map((key) => [key, process.env[key]]),
  );
  function run(command, args, cwd = repository) {
    return execFileSync(command, args, {
      cwd,
      env: environment,
      stdio: 'inherit',
    });
  }
  await mkdir(resolve('.cache'), { recursive: true });
  if (!existsSync(repository)) {
    run(
      'git',
      [
        'clone',
        '--filter=blob:none',
        '--no-checkout',
        'https://github.com/HeyPuter/everything.git',
        repository,
      ],
      resolve('.cache'),
    );
    run('git', ['sparse-checkout', 'set', 'src/audio-studio']);
  }
  run('git', ['checkout', '--detach', revision]);
  const check = spawnSync(
    'git',
    ['apply', '--check', '--ignore-space-change', patch],
    { cwd: repository, env: environment },
  );
  if (check.status === 0) {
    run('git', ['apply', '--ignore-space-change', patch]);
  } else {
    const applied = spawnSync(
      'git',
      ['apply', '--reverse', '--check', '--ignore-space-change', patch],
      { cwd: repository, env: environment },
    );
    if (applied.status !== 0)
      throw new Error(
        `Audio Studio patch could not be applied: ${check.stderr}`,
        { cause: check.error },
      );
  }
  const npm = process.env.npm_execpath;
  if (!npm) throw new Error('Run this builder through npm run build:audio.');
  run(
    process.execPath,
    [
      npm,
      'ci',
      '--ignore-scripts',
      '--no-fund',
      '--registry=https://registry.npmjs.org',
    ],
    source,
  );
  run(process.execPath, [npm, 'run', 'build'], source);
  await mkdir(destination, { recursive: true });
  await cp(resolve(source, 'dist'), destination, { recursive: true });
  await cp(resolve(source, 'LICENSE'), resolve(destination, 'LICENSE.txt'));

  const zip = new JSZip();
  const paths = execFileSync('git', ['ls-files', '-z', 'src/audio-studio'], {
    cwd: repository,
    env: environment,
    encoding: 'utf8',
  })
    .split('\0')
    .filter(Boolean);
  for (const path of paths) {
    zip.file(
      path.slice('src/audio-studio/'.length),
      await readFile(resolve(repository, path)),
    );
  }
  zip.file('pocket-tools.patch', await readFile(patch));
  zip.file(
    'POCKET-TOOLS.txt',
    `Audio Studio 2.0.0, self-hosted by Pocket Tools.
Upstream: https://github.com/HeyPuter/everything/tree/${revision}/src/audio-studio
License: AGPL-3.0-only; see LICENSE.
This archive contains the matching modified source, committed WASM binaries,
and their Rust sources. Changes remove Puter/analytics scripts and the
origin-wide service-worker cleanup, add source/license links and local-only
browser wording, and update undici/ws test dependencies.
Cloud and online AI are unavailable.
Build with Node.js 24:
npm ci --ignore-scripts --registry=https://registry.npmjs.org
npm run build
Serve dist/ using any static web server. Pocket Tools additionally serves
this source.zip and LICENSE.txt next to index.html, and injects the
same-origin CSP below. No backend or cross-origin isolation is required.
`,
  );

  const entry = resolve(destination, 'index.html');
  const html = await readFile(entry, 'utf8');
  const hashes = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)]
    .filter((match) => match[1].trim())
    .map(
      (match) =>
        `'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`,
    );
  const policy = `default-src 'self' blob: data:; connect-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'`;
  zip.file('POCKET-CSP.txt', policy);
  await writeFile(
    resolve(destination, 'source.zip'),
    await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }),
  );
  await writeFile(
    entry,
    html.replace(
      '<head>',
      `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`,
    ),
  );
  await writeFile(marker, fingerprint);
}
