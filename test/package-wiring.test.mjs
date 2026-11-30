import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { collectArtifacts, packageTargets, ship } from '../.agents/skills/desktop-build-tauri-local-install/scripts/release.mjs';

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
  write(root, 'Cargo.toml', '[workspace.metadata.agent-first-harness] # selected on any host\n' +
    'target-platforms = [\n  "windows",\n  \'linux\', # local package\n]\n' +
    '[workspace.dependencies]\nignore = { path = "test" }\n');
  assert.deepEqual(packageTargets({ root }), ['windows', 'linux']);
});

test('uses a Windows-safe relative overlay and the actual Cargo member for target configuration', async t => {
  const target = { darwin: 'macos', win32: 'windows' }[process.platform];
  if (!target) return t.skip('requires a Tauri release host');
  const scratch = temporary(t);
  const root = path.join(scratch, 'project with spaces');
  const native = 'sample_gui/src-tauri';
  const manifest = write(root, native + '/Cargo.toml', '');
  write(root, native + '/tauri.release.conf.json', '{}');
  write(root, 'sample_gui/package.json', '{}');

  const workspace = { facts: { 'project-id': 'sample', 'target-platforms': [target] },
    members: [{ name: 'sample_gui', manifest_path: manifest }] };
  const artifactRoot = path.join(scratch, 'cargo output');
  const module = write(scratch, 'resources.mjs',
    `export function workspace() { return ${JSON.stringify(workspace)}; }\n` +
    'export function resolveCargoDeviceTarget({projectRoot, manifestPath}) {\n' +
    `  if (projectRoot !== ${JSON.stringify(root)} || manifestPath !== ${JSON.stringify(manifest)}) throw Error('wrong Cargo member');\n` +
    `  return ${JSON.stringify(artifactRoot)};\n}\n`);
  const route = await ship({ root, target, skillResource: () => pathToFileURL(module) });
  assert.equal(route.artifactRoot, artifactRoot);
  assert.equal(route.args.at(-1), 'src-tauri/tauri.release.conf.json');
  assert.ok(route.args.every(arg => /^[a-z0-9_:@=./-]+$/iu.test(arg)));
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
