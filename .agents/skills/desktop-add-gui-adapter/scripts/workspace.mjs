import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { sharedWorkspace } from '../../bifang-tauri-rust-core/scripts/workspace.mjs';
import { backendSecurity, contentSecurityPolicy } from './backend.mjs';
import { profileFromPlan } from './tauri_profile_from_plan.mjs';

const tauriConfig = 'src-tauri/tauri.conf.json';
const backendConfig = 'backend.config.json';
const testOverlay = 'src-tauri/tauri.test.conf.json';
const testConfig = baseUrls => ({ app: { security: { csp: contentSecurityPolicy(baseUrls.test) } } });
const stages = ['dev', 'test', 'beta', 'release'];

export function validateOptions({ options = {}, plan, identity }) {
  for (const key of Object.keys(options)) {
    if (key !== 'sidebarMode') throw new Error('未知 Tauri 初始化参数：' + key);
  }
  if (identity.targetPlatforms.some(platform => !['macos', 'windows', 'linux'].includes(platform))) {
    throw new Error('Tauri 初始化支持 macOS、Windows、Linux 目标');
  }
  const profile = profileFromPlan(plan, options.sidebarMode);
  const unsupported = Object.entries(profile).filter(([field, value]) =>
    !['single_instance', 'deep_link', 'sidebar_mode'].includes(field) && value === 'enabled');
  if (unsupported.length) throw new Error('需在创建前为这些选项补齐自动接线：' + unsupported.map(([field]) => field).join('、'));
  return { profile };
}

function guiDirectory(root) {
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).map(entry => entry.name).sort()
    .find(name => fs.lstatSync(path.join(root, name, tauriConfig), { throwIfNoEntry: false })?.isFile());
}

/** 读取 GUI 成员已配置的各阶段服务地址，校验由 Harness 统一完成。 */
export function inspectBackend({ root }) {
  const gui = guiDirectory(root);
  if (!gui) return null;
  const file = path.join(root, gui, backendConfig);
  const exists = fs.lstatSync(file, { throwIfNoEntry: false })?.isFile();
  let data = null;
  try {
    data = exists ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  } catch {
    data = null;
  }
  const baseUrls = {};
  const sources = {};
  for (const stage of stages) {
    if (typeof data?.[stage] !== 'string' || !data[stage]) continue;
    baseUrls[stage] = data[stage];
    sources[stage] = gui + '/' + backendConfig;
  }
  return { connected: Boolean(exists), baseUrls, sources };
}

/** 按完整地址表生成 backend.config.json 并增量同步 CSP（保留自定义策略）。 */
export function renderBackend({ root, baseUrls }) {
  const gui = guiDirectory(root);
  if (!gui) throw new Error('Tauri 成员缺少 ' + tauriConfig);
  const previous = inspectBackend({ root })?.baseUrls ?? {};
  const config = JSON.parse(fs.readFileSync(path.join(root, gui, tauriConfig), 'utf8'));
  const { csp, devCsp, ...security } = config.app?.security ?? {};
  config.app = { ...config.app, security: { ...security, ...backendSecurity(baseUrls, { csp, devCsp }, previous) } };
  return [
    { path: gui + '/' + backendConfig, content: json(baseUrls) },
    { path: gui + '/' + tauriConfig, content: json(config) },
    { path: gui + '/' + testOverlay, content: json(testConfig(baseUrls)) },
  ];
}

const source = relative => fs.readFileSync(new URL('../assets/workspace/' + relative, import.meta.url), 'utf8');
const json = value => JSON.stringify(value, null, 2) + '\n';
const bundleIcons = ['32x32.png', 'icon.icns', 'icon.ico'];
const crates = {
  tauri: '~2.13.1', 'tauri-build': '2.8.1', 'tauri-plugin-os': '2.4.0',
  'tauri-plugin-window-state': '2.5.1', 'tauri-plugin-dialog': '2.9.0',
  'tauri-plugin-single-instance': '2.5.5', 'tauri-plugin-deep-link': '2.6.3',
  serde: '1.0.229', serde_json: '1.0.157',
};
const dependencies = [
  'react', 'react-dom', '@mantine/core', '@mantine/hooks', '@tabler/icons-react', '@tanstack/react-router',
  '@tanstack/react-query', '@tauri-apps/api', '@tauri-apps/plugin-dialog', 'i18next', 'react-i18next',
];
const devDependencies = ['@tauri-apps/cli', '@types/node', '@types/react', '@types/react-dom', '@vitejs/plugin-react', 'typescript', 'vite'];

/** 共用 React 依赖与工具范围来自 react.foundation，Tauri 只登记宿主专有包。 */
function frontendCatalog(skillResource) {
  const read = url => JSON.parse(fs.readFileSync(url, 'utf8'));
  const shared = read(skillResource('react.foundation', 'references/registry-candidates.json'));
  const host = read(new URL('../references/frontend-registry-candidates.json', import.meta.url));
  return { npm: { ...shared.npm, ...host.npm }, constraints: { ...shared.constraints, ...host.constraints } };
}

function packageManifest(name, version, { npm, constraints }) {
  const select = names => Object.fromEntries(names.map(key => [key, npm[key].dependencyRange ?? '^' + npm[key].version]));
  return json({ name: name.replaceAll('_', '-'), private: true, type: 'module', version,
    scripts: { dev: 'vite', build: 'tsc --noEmit && vite build', tauri: 'tauri' },
    engines: { node: constraints.node, pnpm: constraints.pnpm }, dependencies: select(dependencies), devDependencies: select(devDependencies) });
}

function renderNative({ projectId, nameZh, nameEn }, profile, scheme) {
  const single = profile.single_instance === 'enabled';
  const deep = profile.deep_link === 'enabled';
  const values = {
    CORE_CRATE: projectId + '_core', NAME_ZH: JSON.stringify(nameZh), NAME_EN: JSON.stringify(nameEn),
    RESTORE: single ? source('restore.rs') : '',
    DEEP_LINK: deep ? source('deep_link.rs.template').replace('__URL__', scheme + '://restore') : '',
    PLUGINS: single ? '.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| restore_main_window(app)))' +
      (deep ? '\n        .plugin(tauri_plugin_deep_link::init())' : '') : '',
    SETUP: deep ? '.setup(|app| configure_deep_links(app))' : '',
    TESTS: deep ? source('native_tests.rs') : '',
  };
  const rendered = source('lib.rs.template').replace(/__([A-Z_]+)__/gu, (_, name) => {
    if (!Object.hasOwn(values, name)) throw new Error('未知 Tauri 模板变量：' + name);
    return values[name];
  });
  const formatted = spawnSync('rustfmt', ['--edition', '2024', '--emit', 'stdout', '--config', 'skip_children=true'], {
    input: rendered, encoding: 'utf8', timeout: 30_000,
  });
  if (formatted.status !== 0) throw new Error('Tauri Rust 模板格式检查失败：' + (formatted.error?.message ?? formatted.stderr));
  return formatted.stdout;
}

function memberManifest(projectId, plugins, deep) {
  const name = projectId + '_gui';
  const deps = [projectId + '_core', 'tauri', 'serde', 'serde_json', ...plugins].map(key => {
    if (key === 'tauri-plugin-single-instance' && deep) {
      return key + ' = { workspace = true, features = ["deep-link"] }';
    }
    return key + '.workspace = true';
  });
  return [
    '[package]', 'name = "' + name + '"', 'version.workspace = true', 'edition.workspace = true', 'rust-version.workspace = true',
    '', '[build-dependencies]', 'tauri-build.workspace = true', '', '[dependencies]', ...deps, '',
  ].join('\n');
}

export async function initialize({ root, identity, options, backend, plan, scaffoldIcon, skillResource, identityResources = {} }) {
  const { profile } = validateOptions({ options, plan, identity });
  const { serverMode, baseUrls } = backend;
  const single = profile.single_instance === 'enabled';
  const deep = profile.deep_link === 'enabled';
  const { projectId, nameZh, nameEn } = identity;
  const logoPath = identityResources.logo ? '/app-identity/logo.png' : undefined;
  const { facts, core } = (await sharedWorkspace(skillResource)).workspace(root);
  if (facts['project-id'] !== projectId || facts.interfaces.length) throw new Error('需要同名的 core-only 工作区');
  const gui = projectId + '_gui';
  const member = gui + '/src-tauri';
  const scheme = 'app-' + projectId.replaceAll('_', '-');
  const selectedPlugins = [
    'tauri-plugin-os', 'tauri-plugin-window-state', 'tauri-plugin-dialog',
    ...(single ? ['tauri-plugin-single-instance'] : []), ...(deep ? ['tauri-plugin-deep-link'] : []),
  ];
  const cargo = path.join(root, 'Cargo.toml');
  const original = fs.readFileSync(cargo, 'utf8');
  const rootDeps = ['tauri', 'tauri-build', 'serde', 'serde_json', ...selectedPlugins].map(name => {
    const version = JSON.stringify(crates[name]);
    if (name === 'tauri-plugin-dialog') {
      // rfd 的旧 GTK 绑定与 Tauri 2.13 的 GTK 绑定不能共用一个 Cargo 图。
      return name + ' = { version = ' + version + ', default-features = false, features = ["xdg-portal"] }';
    }
    const features = name === 'serde' ? ['derive'] : [];
    return name + ' = ' + (features.length ? '{ version = ' + version + ', features = ' + JSON.stringify(features) + ' }' : version);
  });
  const mirrorFiles = [gui + '/package.json', member + '/tauri.conf.json'];
  const nextCargo = original.replace(/^members = .*$/mu, 'members = ' + JSON.stringify([projectId + '_core', member]))
    .replace(/^interfaces = \[\]$/mu, 'interfaces = ["gui"]\ngui-framework = "tauri"\ngui-root = "' + gui +
      '"\nversion-mirrors = ' + JSON.stringify(mirrorFiles)) + rootDeps.join('\n') + '\n';
  const config = {
    productName: nameEn, identifier: 'com.bifang.' + projectId.replaceAll('_', '-'), version: core.version,
    build: { beforeDevCommand: 'pnpm dev', beforeBuildCommand: 'pnpm build',
      devUrl: 'http://localhost:1420', frontendDist: '../dist' },
    app: { windows: [{ label: 'main', title: nameZh + ' v' + core.version, width: 1440, height: 900,
      minWidth: 960, minHeight: 640, center: true, preventOverflow: true }],
    security: { capabilities: ['main'], ...backendSecurity(baseUrls) } },
    bundle: {
      active: true,
      icon: bundleIcons.map(name => 'icons/' + name),
      ...(identity.targetPlatforms.includes('linux') ? {
        linux: { deb: { depends: ['xdg-desktop-portal', 'zenity'] } },
      } : {}),
    },
    ...(deep ? { plugins: { 'deep-link': { desktop: { schemes: [scheme] } } } } : {}),
  };
  const files = new Map([
    [gui + '/package.json', packageManifest(gui, core.version, frontendCatalog(skillResource))],
    [gui + '/index.html', source('index.html')],
    [gui + '/vite.config.ts', source(serverMode === 'none' ? 'vite.config.ts' : 'vite-backend.config.ts')],
    [gui + '/tsconfig.json', source('tsconfig.json')],
    [gui + '/src/main.tsx', source('main.tsx')],
    [gui + '/src/startup-language.ts', source('startup-language.ts')],
    [gui + '/src/style.css', source('style.css')],
    [gui + '/src/identity.ts', "export const identity: { nameZh: string; nameEn: string; sidebarMode: 'compact' | 'detailed'; logoPath?: string } = " +
      json({ nameZh, nameEn, sidebarMode: profile.sidebar_mode, logoPath }).trimEnd() + ';\n'],
    [member + '/Cargo.toml', memberManifest(projectId, selectedPlugins, deep)],
    [member + '/build.rs', 'fn main() {\n    tauri_build::build();\n}\n'],
    // tauri-build 在 cargo check/test 时生成 gen/schemas，与官方模板一样不纳入版本库。
    [member + '/.gitignore', '/gen/schemas\n'],
    [member + '/src/main.rs', '#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]\n\nfn main() -> tauri::Result<()> {\n    ' + gui + '::run()\n}\n'],
    [member + '/src/lib.rs', renderNative(identity, profile, scheme)],
    [member + '/tauri.conf.json', json(config)],
    [member + '/tauri.release.conf.json', json({ bundle: { resources: { '../../release-notes.json': 'release-notes.json' } } })],
    [member + '/capabilities/main.json', json({ identifier: 'main', windows: ['main'], permissions: ['core:default', 'dialog:default'] })],
    ['docs/GUI_APP_PROFILE.md', '# ' + nameZh + ' 桌面配置\n\n' + nameEn + '\n\n' +
      '\x60\x60\x60gui-initialization-config\n' + Object.entries(profile).map(([key, value]) => key + ' = ' + value).join('\n') + '\n\x60\x60\x60\n'],
  ]);
  if (serverMode !== 'none') {
    files.set(gui + '/backend.config.json', json(baseUrls));
    files.set(gui + '/' + testOverlay, json(testConfig(baseUrls)));
    files.set(gui + '/src/backend.ts', source('backend.ts'));
  }
  for (const name of bundleIcons) files.set(member + '/icons/' + name, scaffoldIcon(name));
  if (logoPath) files.set(gui + '/public' + logoPath, identityResources.logo);
  for (const [relative, bytes] of files) {
    const file = path.join(root, relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes, { flag: 'wx' });
  }
  fs.writeFileSync(cargo, nextCargo);
  return { member: gui, serverMode, optional: { singleInstance: single, deepLink: deep } };
}

export async function check({ root, plan, skillResource }) {
  const { facts, members, core } = (await sharedWorkspace(skillResource)).workspace(root);
  const member = members.find(pkg => pkg.name === facts['project-id'] + '_gui');
  if (!facts.interfaces.includes('gui') || ![undefined, 'tauri'].includes(facts['gui-framework']) || !member) {
    throw new Error('项目没有与所选能力对应的 Tauri workspace');
  }
  const native = path.dirname(member.manifest_path);
  const config = JSON.parse(fs.readFileSync(path.join(native, 'tauri.conf.json'), 'utf8'));
  if (!config.app?.windows?.some(window => window.label === 'main') ||
      !member.dependencies.some(dep => dep.name === core.name)) throw new Error('Tauri 主窗口或共享核心接线缺失');
  const snapshot = fs.readFileSync(path.join(root, 'docs/GUI_APP_PROFILE.md'), 'utf8');
  const match = [...snapshot.matchAll(/\x60\x60\x60gui-initialization-config[ \t]*\r?\n([\s\S]+?)\r?\n\x60\x60\x60/gu)];
  if (match.length !== 1) throw new Error('需要唯一的 Tauri 桌面配置块');
  const profile = profileFromPlan(plan);
  for (const [field, expected] of Object.entries(profile)) {
    if (field === 'sidebar_mode') continue;
    const values = [...match[0][1].matchAll(new RegExp('^' + field + '\\s*[:=]\\s*(enabled|disabled)\\s*$', 'gmu'))];
    if (values.length !== 1 || values[0][1] !== expected) throw new Error('选择与现有 Tauri 设置不同：' + field);
  }
  const dependencyNames = new Set(member.dependencies.map(dep => dep.name));
  for (const capability of ['os', 'window-state', 'dialog']) {
    if (!dependencyNames.has('tauri-plugin-' + capability)) throw new Error('Tauri 固定插件缺失：' + capability);
  }
  for (const [field, plugin] of [['single_instance', 'single-instance'], ['deep_link', 'deep-link']]) {
    if ((profile[field] === 'enabled') !== dependencyNames.has('tauri-plugin-' + plugin)) {
      throw new Error('Tauri 配置与插件依赖不一致：' + field);
    }
  }
  const scheme = 'app-' + facts['project-id'].replaceAll('_', '-');
  const deep = profile.deep_link === 'enabled';
  const single = member.dependencies.find(dep => dep.name === 'tauri-plugin-single-instance');
  if (deep !== Boolean(single?.features.includes('deep-link')) ||
      deep !== Boolean(config.plugins?.['deep-link']?.desktop?.schemes?.includes(scheme))) {
    throw new Error('Tauri 深链接依赖 feature 或身份派生协议不一致');
  }
  const cwd = path.relative(root, path.dirname(native)).split(path.sep).join('/') || '.';
  const manifest = path.join(root, cwd, 'package.json');
  const scripts = fs.lstatSync(manifest, { throwIfNoEntry: false })?.isFile()
    ? JSON.parse(fs.readFileSync(manifest, 'utf8')).scripts : undefined;
  return { status: 'structure-verified', member: member.name, platforms: facts['target-platforms'], packageManager: 'pnpm',
    singleInstance: profile.single_instance, deepLink: profile.deep_link,
    ...(typeof scripts?.tauri === 'string' && scripts.tauri.trim() ? { workspace: { technologies: ['Tauri', 'Rust', 'React', 'Vite'],
      development: [{ id: 'tauri', cwd, command: 'pnpm', args: ['run', 'tauri', 'dev'] }],
    } } : {}),
    rustCore: facts['project-id'] + '_core',
    unit: { cwd: '.', command: 'cargo', args: ['test', '-p', core.name, '--lib'], reporter: 'cargo' },
  };
}
