import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { initialize, inspectBackend, renderBackend, validateOptions } from '../.agents/skills/desktop-add-gui-adapter/scripts/workspace.mjs';

const plan = { schemaVersion: 1, steps: [{ id: 'tauri.adapter' }] };
const reactCatalog = new URL('../../bifang-skills-for-react/.agents/skills/bifang-react-foundation/references/registry-candidates.json', import.meta.url);
const identity = { projectId: 'fixture', nameZh: '接线夹具', nameEn: 'Backend Fixture', targetPlatforms: ['macos'] };

test('backend fields arrive normalized from Harness and are not accepted as adapter options', () => {
  assert.throws(() => validateOptions({ plan, identity, options: { serverMode: 'create' } }), /未知 Tauri 初始化参数/u);
  assert.throws(() => validateOptions({ plan, identity, options: { devBaseUrl: 'http://localhost:8080' } }), /未知 Tauri 初始化参数/u);
});

test('generates the frontend client and adds only applicable origins for connected projects', async t => {
  const scratch = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-tauri-backend-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const projectId = 'fixture';
  const shared = path.join(scratch, 'core.mjs');
  fs.writeFileSync(shared, 'export function workspace() { return ' +
    JSON.stringify({ facts: { 'project-id': projectId, interfaces: [] }, core: { version: '0.1.0' } }) + '; }\n');
  const plain = 'ipc: http://ipc.localhost';
  const cases = [
    { serverMode: 'none' },
    { serverMode: 'create', dev: 'http://127.0.0.1:8080' },
    { serverMode: 'existing', dev: 'https://development.example.test/v1', release: 'https://api.example.test/api' },
  ];
  for (const { serverMode, dev, release } of cases) {
    const backend = { serverMode, baseUrls: { ...(dev ? { dev } : {}), ...(release ? { release } : {}) } };
    const root = path.join(scratch, serverMode);
    fs.mkdirSync(root);
    fs.writeFileSync(path.join(root, 'Cargo.toml'), '[workspace]\nmembers = ["fixture_core"]\ninterfaces = []\n[workspace.dependencies]\n');
    const result = await initialize({
      root, identity, options: {}, backend, plan,
      scaffoldIcon: () => Buffer.from('fixture icon'),
      skillResource: id => id === 'react.foundation' ? reactCatalog : pathToFileURL(shared),
    });
    assert.equal(result.serverMode, serverMode);
    const gui = path.join(root, result.member);
    const manifest = JSON.parse(fs.readFileSync(path.join(gui, 'package.json'), 'utf8'));
    assert.equal(manifest.dependencies.react, '^19.3.1');
    assert.equal(manifest.dependencies['@tauri-apps/api'], '>=2.13.0 <2.14.0');
    assert.equal(manifest.devDependencies.typescript, '>=6.0.3 <6.1.0');
    assert.deepEqual(manifest.engines, { node: '^24.22.3 || >=26.0.0', pnpm: '>=12.23.0' });
    const config = JSON.parse(fs.readFileSync(path.join(gui, 'src-tauri/tauri.conf.json'), 'utf8'));
    const sources = release ? plain + ' ' + new URL(release).origin : plain;
    assert.ok(config.app.security.csp.includes('connect-src ' + sources + ';'));
    assert.equal(fs.existsSync(path.join(gui, 'src/backend.ts')), Boolean(dev));
    assert.equal(fs.existsSync(path.join(gui, 'backend.config.json')), Boolean(dev));
    if (!dev) {
      assert.ok(!Object.hasOwn(config.app.security, 'devCsp'));
      assert.doesNotMatch(fs.readFileSync(path.join(gui, 'vite.config.ts'), 'utf8'), /backend\.config/u);
      continue;
    }
    const devOrigin = new URL(dev).origin;
    assert.ok(config.app.security.devCsp.includes('connect-src ' + plain + ' ' + devOrigin));
    assert.ok(!config.app.security.csp.includes(devOrigin));
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(gui, 'backend.config.json'), 'utf8')),
      { dev, ...(release ? { release } : {}) });
    assert.match(fs.readFileSync(path.join(gui, 'vite.config.ts'), 'utf8'), /BIFANG_STAGE/u);
    const inspected = inspectBackend({ root });
    assert.deepEqual(inspected, { connected: true, baseUrls: backend.baseUrls,
      sources: Object.fromEntries(Object.keys(backend.baseUrls).map(stage => [stage, result.member + '/backend.config.json'])) });
    const beta = 'https://beta.example.test';
    const testUrl = 'http://test.example.test:9090';
    const [backendFile, configFile, overlay] = renderBackend({ root, baseUrls: { ...backend.baseUrls, beta, test: testUrl } });
    assert.deepEqual(JSON.parse(backendFile.content), { ...backend.baseUrls, beta, test: testUrl });
    assert.ok(JSON.parse(configFile.content).app.security.csp.includes(new URL(beta).origin));
    assert.ok(!JSON.parse(configFile.content).app.security.csp.includes(testUrl));
    assert.equal(overlay.path, result.member + '/src-tauri/tauri.test.conf.json');
    assert.ok(JSON.parse(overlay.content).app.security.csp.includes(testUrl));
  }
});
