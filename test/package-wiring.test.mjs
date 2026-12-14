import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { collectArtifacts, packageTargets, ship } from '../.agents/skills/desktop-build-tauri-local-install/scripts/release.mjs';
import { publishDebCollection } from '../.agents/skills/desktop-build-tauri-local-install/scripts/tauri_deb_artifacts.mjs';

function temporary(t) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-tauri-package-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function write(root, relative, content) {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
}

test('lists only the platforms declared by the Tauri workspace', t => {
  const root = temporary(t);
  write(root, 'Cargo.toml', '[workspace.metadata.bifang-harness] # selected on any host\n' +
    'target-platforms = [\n  "windows",\n  \'linux\', # local package\n]\n' +
    '[workspace.dependencies]\nignore = { path = "test" }\n');
  assert.deepEqual(packageTargets({ root }), ['windows', 'linux']);
});

test('uses a Windows-safe relative overlay and the actual Cargo member for target configuration', async t => {
  const target = { darwin: 'macos', win32: 'windows', linux: 'linux' }[process.platform];
  if (!target) return t.skip('requires a Tauri release host');
  const scratch = temporary(t);
  const root = path.join(scratch, 'project with spaces');
  const native = 'sample_gui/src-tauri';
  const manifest = write(root, native + '/Cargo.toml', '');
  write(root, native + '/tauri.release.conf.json', JSON.stringify({ bundle: { createUpdaterArtifacts: true } }));
  write(root, 'sample_gui/package.json', '{}');

  const workspace = { facts: { 'project-id': 'sample', 'target-platforms': [target] },
    members: [{ name: 'sample_gui', manifest_path: manifest }] };
  const artifactRoot = path.join(scratch, 'cargo output');
  const module = write(scratch, 'resources.mjs',
    `export function workspace() { return ${JSON.stringify(workspace)}; }\n` +
    'export function assertDependencyLocks() { return { policy: "tracked" }; }\n' +
    'export function resolveCargoDeviceTarget({projectRoot, manifestPath, buildDirectory}) {\n' +
    `  if (projectRoot !== ${JSON.stringify(root)} || manifestPath !== ${JSON.stringify(manifest)} || buildDirectory !== ${JSON.stringify(path.dirname(manifest))}) throw Error('wrong Cargo build context');\n` +
    `  return ${JSON.stringify(artifactRoot)};\n}\n`);
  const route = await ship({ root, target, skillResource: () => pathToFileURL(module) });
  const request = { root, target, stage: 'test', skillResource: () => pathToFileURL(module) };
  write(root, 'sample_gui/backend.config.json', '{}');
  await assert.rejects(ship(request), /tauri.test.conf.json/u);
  write(root, native + '/tauri.test.conf.json', '{}');
  const testRoute = await ship(request);
  assert.deepEqual(testRoute.args.slice(5, 9), ['--config', 'src-tauri/tauri.release.conf.json', '--config', 'src-tauri/tauri.test.conf.json']);
  const expectedOverlay = fileURLToPath(new URL(
    '../.agents/skills/desktop-build-tauri-local-install/references/installer-only.conf.json', import.meta.url));
  for (const build of [route, testRoute]) {
    const overlayIndex = build.args.lastIndexOf('--config') + 1;
    const installerOverlay = build.args[overlayIndex];
    assert.equal(installerOverlay, expectedOverlay);
    if (target !== 'linux') {
      assert.ok(build.args.every((arg, index) => index === overlayIndex || /^[a-z0-9_:@=./-]+$/iu.test(arg)));
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(installerOverlay, 'utf8')), { bundle: { createUpdaterArtifacts: false } });
    assert.equal(build.args.includes('--no-sign'), target === 'linux');
  }
  assert.equal(route.artifactRoot, artifactRoot);
  assert.deepEqual(route.cargo, { manifestPath: native + '/Cargo.toml', buildDirectory: native });
  assert.equal(route.requiresReleaseNotes, true);
  assert.equal(route.args[route.args.indexOf('--config') + 1], 'src-tauri/tauri.release.conf.json');
  if (target === 'linux') {
    assert.deepEqual(route.args.slice(-6), ['--ci', '--no-sign', '--target', route.triple, '--', '--locked']);
    assert.ok(route.args.includes('deb,appimage'));
    assert.equal(route.releaseCandidate, false);
    assert.equal(route.artifactPurpose, 'local-install-test');
  }
});

test('collects the final installer using the bundle report, including paths with spaces', t => {
  const scratch = temporary(t);
  const artifactRoot = path.join(scratch, 'global cargo target');
  const macos = write(artifactRoot, 'aarch64-apple-darwin/release/bundle/dmg/示例 App.dmg', 'fixture DMG');
  const windows = write(artifactRoot, 'release/bundle/nsis/Sample (English).exe', 'fixture NSIS');
  for (const [target, installer] of [['macos', macos], ['windows', windows]]) {
    const stderr = '\u001b[1m    Finished\u001b[0m [tauri_bundler::bundle] 1 bundle at:\r\n' +
      `        ${installer} (10 B)\r\n        ${installer}.zip (updater) (12 B)\r\n\r\n` +
      '    Finished 1 updater signature at:\r\n        /somewhere/installer.sig\r\n';
    assert.deepEqual(collectArtifacts({ route: { target, artifactRoot }, stdout: '', stderr }), [installer]);
    const failed = message => collectArtifacts({ route: { target, artifactRoot }, stdout: '', stderr: message });
    assert.throws(() => failed('Bundling ' + installer), /未报告本次构建/u);
    assert.throws(() => failed(`Finished 1 bundle at:\n        ${installer}.txt\n`), /未报告本次构建/u);
    assert.throws(() => failed(`Finished 1 bundle at:\n        ${installer.replace(path.basename(installer), 'missing' + path.extname(installer))}\n`), /缺失/u);
  }
  const outside = write(scratch, 'other/release/bundle/dmg/Other.dmg', 'other DMG');
  assert.throws(() => collectArtifacts({ route: { target: 'macos', artifactRoot }, stdout: '',
    stderr: `Finished 1 bundle at:\n        ${outside}\n` }), /不在本次 Cargo 输出目录/u);
});

test('requires both Linux bundle formats from the selected native triple', t => {
  const artifactRoot = temporary(t);
  const triple = 'x86_64-unknown-linux-gnu';
  const route = { target: 'linux', artifactRoot, triple };
  const deb = write(artifactRoot, triple + '/release/bundle/deb/example.deb', 'package');
  const image = write(artifactRoot, 'aarch64-unknown-linux-gnu/release/bundle/appimage/example.AppImage', 'image');
  const collect = (...paths) => collectArtifacts({ route, stderr: '', stdout:
    'Finished ' + paths.length + ' bundles at:\n' + paths.map(file => '        ' + file + ' (7 B)').join('\n') + '\n' });
  assert.throws(() => collect(deb), /未报告本次构建的 appimage/u);
  assert.throws(() => collect(image), /未报告本次构建的 deb/u);
  assert.throws(() => collect(deb, image), /不在本次 Cargo 输出目录/u);
});

test('delivers the proof sidecars only for a normalized deb from this build', async t => {
  const artifactRoot = temporary(t);
  const triple = 'x86_64-unknown-linux-gnu';
  const route = { target: 'linux', artifactRoot, triple };
  const deb = write(artifactRoot, triple + '/release/bundle/deb/example.deb', 'original');
  const image = write(artifactRoot, triple + '/release/bundle/appimage/example.AppImage', 'image');
  const build = { route, stdout: '', stderr: 'Finished 2 bundles at:\n        ' + deb + '\n        ' + image + '\n' };
  write(artifactRoot, path.relative(artifactRoot, deb) + '.sha256', 'stale');
  assert.deepEqual(await collectArtifacts(build, ({ input }) => ({ output: input })), [deb, image]);
  const corrected = write(artifactRoot, 'corrected.deb', 'corrected');
  const published = publishDebCollection(path.join(artifactRoot, 'linux-local'), corrected, 'example.deb', {});
  const files = await collectArtifacts(build, ({ input }) => {
    assert.equal(input, deb);
    return published;
  });
  assert.deepEqual(files, [published.output, published.output + '.sha256', published.output + '.inspection.json', image]);
  assert.ok(files.every(file => fs.lstatSync(file).isFile()));
});

test('a member of the Workspace root Cargo workspace reads target platforms from its own metadata table', t => {
  const workspace = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-tauri-unified-'));
  t.after(() => fs.rmSync(workspace, { recursive: true, force: true }));
  const root = path.join(workspace, 'ledger_tauri');
  fs.mkdirSync(root);
  fs.writeFileSync(path.join(workspace, 'Cargo.toml'), '[workspace]\nmembers = []\n' +
    '[workspace.metadata.bifang-harness.projects.desk_tauri]\ntarget-platforms = ["windows"]\n' +
    '[workspace.metadata.bifang-harness.projects.ledger_tauri]\ntarget-platforms = ["macos", "linux"]\n');
  assert.deepEqual(packageTargets({ root }), ['macos', 'linux']);
});
