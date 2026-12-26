import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectSubpackages } from './dev-link-subpackages.mjs';
import { ROOT, assertNodeVersion, runTool } from './deploy-tools.mjs';

/**
 * Byte copy that never chmods/chowns the destination. Node's `cpSync` tries to
 * preserve permissions; DSHM's hmdfs user storage rejects chmod with EPERM, so
 * `npm pack` staging failed on the phone. All release entries are ordinary
 * files/directories, so a recursive read/write copy is sufficient.
 */
function copyEntryNoChmod(source, target) {
  const st = statSync(source);
  if (st.isDirectory()) {
    mkdirSync(target, { recursive: true });
    for (const name of readdirSync(source)) copyEntryNoChmod(join(source, name), join(target, name));
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, readFileSync(source));
}

/**
 * Create `<name>-<version>.tgz` without `pnpm pack` / `npm pack`. Those spawn a
 * second Node process for every package; on DSHM's 512 MB guest VM the pack run
 * was OOM-killed. System tar (busybox) is tiny and always present. The staging
 * directory is named `package/` so the tarball keeps npm's expected layout.
 */
function tarGz(run, sourceDir, targetFile, cwd) {
  // Windows ships bsdtar as tar.exe and has neither bash nor busybox on PATH.
  // bsdtar handles gzip compression itself and accepts absolute -C paths, so
  // the release set can be reproduced from a stock Windows workstation too.
  if (process.platform === 'win32') {
    run('tar', ['-czf', targetFile, '-C', sourceDir, 'package'], { cwd });
    return;
  }
  // busybox tar cannot exec `gzip` by name in this guest; pipe through the
  // busybox applet. Streaming keeps the 512 MB VM well clear of the OOM that
  // `pnpm pack` hit.
  run('bash', ['-c', 'set -o pipefail; tar -cf - -C "$1" package | busybox gzip -c > "$2"', '_', sourceDir, targetFile], { cwd });
}

function packDirectory(run, pkgDir, outputDir, file) {
  const tmp = join(outputDir, '.tar-stage-' + Math.random().toString(36).slice(2));
  const stagePkg = join(tmp, 'package');
  mkdirSync(stagePkg, { recursive: true });
  const manifest = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
  const entries = new Set([...(manifest.files || []), 'package.json']);
  for (const item of entries) {
    const source = resolve(pkgDir, item);
    if (relative(pkgDir, source).startsWith('..')) throw new Error('Package path escapes package: ' + item);
    if (!existsSync(source)) continue;
    copyEntryNoChmod(source, join(stagePkg, item));
  }
  for (const extra of ['LICENSE', 'README.md', 'README.en.md', 'README.beginner.md']) {
    const source = join(pkgDir, extra);
    if (existsSync(source) && !existsSync(join(stagePkg, extra))) copyEntryNoChmod(source, join(stagePkg, extra));
  }
  tarGz(run, tmp, join(outputDir, file), outputDir);
  rmSync(tmp, { recursive: true, force: true });
}

export function releaseManifest(main, children, options = {}) {
  const manifest = structuredClone(main);
  manifest.dependencies = { ...manifest.dependencies };
  const assetBaseUrl = options.assetBaseUrl === undefined ? '' : String(options.assetBaseUrl).replace(/\/+$/, '');
  for (const child of children) {
    if (!child.name || !/^\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(child.version || '')) throw new Error('Invalid child version: ' + child.name);
    const file = child.name.replace(/^@/, '').replaceAll('/', '-') + '-' + child.version + '.tgz';
    manifest.dependencies[child.name] = assetBaseUrl ? assetBaseUrl + '/' + file : child.version;
  }
  delete manifest.devDependencies;
  delete manifest.scripts;
  return manifest;
}

export function releaseSetMatches(packages, plan) {
  const expected = [...plan.subs.map((p) => JSON.parse(readFileSync(p.manifest, 'utf8'))), plan.main];
  return Array.isArray(packages) && packages.length === expected.length
    && packages.every((pkg, i) => pkg && pkg.name === expected[i].name && pkg.version === expected[i].version
      && pkg.file === expected[i].name.replace(/^@/, '').replaceAll('/', '-') + '-' + expected[i].version + '.tgz');
}

export function packRelease(options = {}, run = runTool) {
  assertNodeVersion();
  const root = resolve(options.root || ROOT);
  const main = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  // A release tarball cannot rely on stock registry subpackages: media-bridge's
  // browser half requires the main package's module to arrive first, and the
  // mobile fork's client metadata is only in our built tarballs. Point every
  // bundled child at the assets of this same release so pnpm installs the
  // exact bytes we verify here. Tests of the pure helper keep the semver
  // default when no assetBaseUrl is supplied.
  const assetBaseUrl = options.assetBaseUrl === undefined
    ? `https://github.com/HDZM1949/wallpaper-engine-ohos/releases/download/v${main.version}`
    : options.assetBaseUrl;
  // OHOS mobile-lite fork: only the three subpackages the main host half imports
  // (and whose rows are kept) ship in the release set. The other bundles are
  // desktop decoration and would otherwise add ~20 MB (pet-link assets).
  const KEPT_SUBPACKAGES = new Set([
    'dsh-plugin-wallpaper-engine-ohos-about-notice',
    'dsh-plugin-wallpaper-engine-ohos-mascot-avatar',
    'dsh-plugin-wallpaper-engine-ohos-media-bridge',
  ]);
  const subs = collectSubpackages(root).filter((p) => KEPT_SUBPACKAGES.has(p.name));
  if (!subs.length || subs.some((p) => !p.name)) throw new Error('Missing subpackages.');
  const children = subs.map((p) => JSON.parse(readFileSync(p.manifest, 'utf8')));
  run(process.execPath, [join(root, 'scripts', 'build-client.mjs')], { cwd: root });
  const output = resolve(options.output || join(root, '.test-cache', 'release'));
  mkdirSync(output, { recursive: true });
  const dir = mkdtempSync(join(output, 'set-'));
  const stageRoot = join(dir, 'main-stage');
  const stage = join(stageRoot, 'package');
  mkdirSync(stage, { recursive: true });
  for (const item of [...main.files, 'LICENSE', 'README.md', 'README.en.md', 'README.beginner.md']) {
    const source = resolve(root, item);
    if (relative(root, source).startsWith('..')) throw new Error('Package path escapes checkout: ' + item);
    if (!existsSync(source)) throw new Error('Missing package file: ' + item);
    copyEntryNoChmod(source, join(stage, item));
  }
  const manifest = releaseManifest(main, children, { assetBaseUrl });
  writeFileSync(join(stage, 'package.json'), JSON.stringify(manifest, null, 2) + '\n');
  const packages = [];
  for (const [index, p] of subs.entries()) {
    const file = p.name.replace(/^@/, '').replaceAll('/', '-') + '-' + children[index].version + '.tgz';
    packDirectory(run, p.target, dir, file);
    packages.push({ name: p.name, version: children[index].version, file });
  }
  const mainFile = main.name + '-' + main.version + '.tgz';
  tarGz(run, stageRoot, join(dir, mainFile), dir);
  rmSync(stageRoot, { recursive: true, force: true });
  packages.push({ name: main.name, version: main.version, file: mainFile });
  for (const pkg of packages) if (!existsSync(join(dir, pkg.file))) throw new Error('Missing tarball: ' + pkg.file);
  writeFileSync(join(dir, 'release-set.json'), JSON.stringify({ packages, publishOrder: packages.map((p) => p.file) }, null, 2) + '\n');
  console.log('Release set prepared (not published): ' + dir);
  return { dir, manifest, packages };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--output')) throw new Error('Usage: node scripts/pack-release.mjs [--output <directory>]');
    packRelease({ output: args[1] });
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
