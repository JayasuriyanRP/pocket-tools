import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const revision = 'd6bbac4ff99ed810877aaaea314d58042a3733c8';
const source = resolve('.cache', 'openreel');
const pnpm = resolve('node_modules', 'pnpm', 'bin', 'pnpm.cjs');
const destination = resolve('public', 'openreel');
const marker = resolve(destination, '.pocket-build-id');
const inputs = await Promise.all([
  readFile(new URL(import.meta.url)),
  ...[
    'openreel.patch',
    'openreel-package-manager.patch',
    'openreel-browser-build.patch',
  ].map((name) => readFile(resolve('scripts', name))),
]);
const fingerprint = createHash('sha256')
  .update(Buffer.concat(inputs))
  .digest('hex');

if (
  existsSync(resolve(destination, 'index.html')) &&
  existsSync(marker) &&
  (await readFile(marker, 'utf8')) === fingerprint
) {
  console.log('Using the matching self-hosted OpenReel build.');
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

  function run(command, args, cwd = source, env = environment) {
    execFileSync(command, args, { cwd, env, stdio: 'inherit' });
  }

  function packageCommand(args, env = environment) {
    run(process.execPath, [pnpm, ...args], source, env);
  }
  await mkdir(resolve('.cache'), { recursive: true });
  if (!existsSync(source))
    run(
      'git',
      ['clone', 'https://github.com/Augani/openreel-video.git', source],
      resolve('.cache'),
    );
  run('git', ['checkout', '--detach', revision]);
  for (const name of [
    'openreel.patch',
    'openreel-package-manager.patch',
    'openreel-browser-build.patch',
  ]) {
    const patch = resolve('scripts', name);
    const patchCheck = spawnSync(
      'git',
      ['apply', '--ignore-space-change', '--check', patch],
      {
        cwd: source,
        env: environment,
      },
    );
    if (patchCheck.status === 0) {
      run('git', ['apply', '--ignore-space-change', patch]);
    } else {
      const applied = spawnSync(
        'git',
        ['apply', '--ignore-space-change', '--reverse', '--check', patch],
        {
          cwd: source,
          env: environment,
        },
      );
      if (applied.status !== 0)
        throw new Error(
          `OpenReel integration patch could not be applied: ${patchCheck.stderr}`,
          { cause: patchCheck.error },
        );
    }
  }
  packageCommand([
    '--filter',
    '@openreel/web...',
    'install',
    '--frozen-lockfile',
    '--ignore-scripts',
    '--registry=https://registry.npmjs.org',
  ]);
  packageCommand(['--filter', '@openreel/core', 'build:wasm']);
  packageCommand(['--filter', '@openreel/web', 'exec', 'tsc', '--noEmit']);
  // The upstream offline build serves local fonts and omits the threaded FFmpeg fallback.
  packageCommand(
    ['--filter', '@openreel/web', 'exec', 'vite', 'build', '--base', './'],
    {
      ...environment,
      OPENREEL_DESKTOP: '1',
      VITE_PUBLIC_POSTHOG_KEY: '',
      VITE_PUBLIC_POSTHOG_HOST: '',
    },
  );
  await mkdir(destination, { recursive: true });
  await cp(resolve(source, 'apps', 'web', 'dist'), destination, {
    recursive: true,
  });
  await cp(resolve(source, 'LICENSE'), resolve(destination, 'LICENSE.txt'));
  const entry = resolve(destination, 'index.html');
  const html = await readFile(entry, 'utf8');
  const policy =
    "default-src 'self' blob: data:; connect-src 'self' blob: data:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'none'";
  await writeFile(
    entry,
    html
      .replace(/(href|src)="\//g, '$1="./')
      .replace(
        '<head>',
        `<head><meta http-equiv="Content-Security-Policy" content="${policy}">`,
      ),
  );
  await writeFile(marker, fingerprint);
}
