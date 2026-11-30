import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { initialize, validateBackendOptions } from '../.agents/skills/desktop-add-gui-adapter/scripts/workspace.mjs';

const plan = { schemaVersion: 1, steps: [{ id: 'tauri.adapter' }] };
const combined = { ...plan, steps: [...plan.steps, { id: 'go-server.adapter' }] };

test('requires an explicit opt-in and validates the selected backend addresses', () => {
  assert.deepEqual(validateBackendOptions({ plan: combined }), { serverMode: 'none', baseUrls: {} });
  assert.deepEqual(validateBackendOptions({ plan: combined, options: { serverMode: 'create' } }),
    { serverMode: 'create', baseUrls: { dev: 'http://127.0.0.1:8080' } });
  assert.throws(() => validateBackendOptions({ plan, options: { serverMode: 'create' } }), /go-server\.adapter/u);
  assert.throws(() => validateBackendOptions({ plan, options: { serverMode: 'existing' } }), /devBaseUrl/u);
  assert.throws(() => validateBackendOptions({ plan, options: { devBaseUrl: 'http://localhost:8080' } }), /serverMode=none/u);
  for (const devBaseUrl of ['https://token@server.test', 'http:server.test', 'https://server.test;script-src', 'https://server.test/?key=secret']) {
    assert.throws(() => validateBackendOptions({ plan, options: { serverMode: 'existing', devBaseUrl } }), /devBaseUrl/u);
  }
  assert.throws(() => validateBackendOptions({ plan, options: {
    serverMode: 'existing', devBaseUrl: 'https://dev.example.test', releaseBaseUrl: 'http://not-secure.example.test',
  } }), /releaseBaseUrl.*HTTPS/u);
});

test('generates the frontend client and adds only applicable origins for connected projects', async t => {
  const scratch = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'bifang-tauri-backend-'));
  t.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
  const projectId = 'fixture';
  const identity = { projectId, nameZh: '接线夹具', nameEn: 'Backend Fixture', targetPlatforms: ['macos'] };
  const shared = path.join(scratch, 'core.mjs');
  fs.writeFileSync(shared, 'export function workspace() { return ' +
    JSON.stringify({ facts: { 'project-id': projectId, interfaces: [] }, core: { version: '0.1.0' } }) + '; }\n');
  const plain = 'ipc: http://ipc.localhost';
  const cases = [
    { options: {}, serverMode: 'none' },
    { options: { serverMode: 'create' }, serverMode: 'create', dev: 'http://127.0.0.1:8080' },
    {
      options: { serverMode: 'existing', devBaseUrl: 'https://development.example.test/v1/',
        releaseBaseUrl: 'https://api.example.test/api' },
      serverMode: 'existing', dev: 'https://development.example.test/v1', release: 'https://api.example.test/api',
    },
  ];
  for (const { options, serverMode, dev, release } of cases) {
    const root = path.join(scratch, serverMode);
    fs.mkdirSync(root);
    fs.writeFileSync(path.join(root, 'Cargo.toml'), '[workspace]\nmembers = ["fixture_core"]\ninterfaces = []\n[workspace.dependencies]\n');
    const result = await initialize({
      root, identity, options, plan: combined,
      scaffoldIcon: () => Buffer.from('fixture icon'), skillResource: () => pathToFileURL(shared),
    });
    assert.equal(result.serverMode, serverMode);
    const gui = path.join(root, result.member);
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
  }
});
