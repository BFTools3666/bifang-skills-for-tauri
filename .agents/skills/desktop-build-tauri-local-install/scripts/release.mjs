import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { fileURLToPath } from 'node:url';
import { assertLinuxGnu, normalizeTauriDeb } from './normalize_tauri_deb.mjs';
import { sharedWorkspace } from '../../bifang-tauri-rust-core/scripts/workspace.mjs';
import { parseReleaseMetadataArray, projectCargoManifest } from '../../desktop-test-gui-initialization-e2e/scripts/cargo-platforms.mjs';

const host = { darwin: 'macos', win32: 'windows', linux: 'linux' };
const installerConfig = fileURLToPath(new URL('../references/installer-only.conf.json', import.meta.url));
const bundles = {
  macos: [{ name: 'dmg', extension: '.dmg' }],
  windows: [{ name: 'nsis', extension: '.exe' }],
  linux: [{ name: 'deb', extension: '.deb' }, { name: 'appimage', extension: '.appimage' }],
};

export function packageTargets({ root }) {
  const { file, section } = projectCargoManifest(root);
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error('Tauri 项目缺少普通 Cargo.toml');
  return parseReleaseMetadataArray(fs.readFileSync(file, 'utf8'), 'target-platforms', section)
    .filter(target => Object.hasOwn(bundles, target));
}

export async function ship({ root, target, stage = 'release', skillResource }) {
  if (!Object.hasOwn(bundles, target) || target !== host[process.platform]) {
    throw new Error('Tauri 打包需要对应目标的原生宿主：' + target);
  }
  const { facts, members } = (await sharedWorkspace(skillResource)).workspace(root);
  if (!facts['target-platforms'].includes(target)) throw new Error('Tauri 项目未启用目标：' + target);
  const member = members.find(pkg => pkg.name === facts['project-id'] + '_gui');
  if (!member) throw new Error('Tauri 成员缺失');
  const native = path.dirname(member.manifest_path);
  const cwd = path.resolve(root, facts['gui-root'] ?? facts['project-id'] + '_gui');
  const overlay = path.join(native, 'tauri.release.conf.json');
  if (!cwd.startsWith(root + path.sep) || !fs.lstatSync(path.join(cwd, 'package.json')).isFile() ||
      !fs.lstatSync(overlay).isFile()) throw new Error('Tauri 发布资源映射或前端清单缺失');
  const cargoResource = skillResource('rust.core', 'scripts/cargo_device_config.mjs');
  const { resolveCargoDeviceTarget, rustHostTriple } = await import(cargoResource.href);
  const cargoManifest = path.relative(root, member.manifest_path).split(path.sep).join('/');
  const buildDirectory = path.relative(root, native).split(path.sep).join('/') || '.';
  const artifactRoot = resolveCargoDeviceTarget({ projectRoot: root, manifestPath: member.manifest_path, buildDirectory: native });
  const config = path.relative(cwd, overlay).split(path.sep).join('/');
  const formats = bundles[target].map(bundle => bundle.name).join(',');
  const args = ['exec', 'tauri', 'build', '--bundles', formats, '--config', config];
  if (stage === 'test' && fs.lstatSync(path.join(cwd, 'backend.config.json'), { throwIfNoEntry: false })?.isFile()) {
    const testConfig = path.join(native, 'tauri.test.conf.json');
    if (!fs.lstatSync(testConfig, { throwIfNoEntry: false })?.isFile()) {
      throw new Error('Tauri test 打包需要 tauri.test.conf.json，请用 Harness backend 同步 test 地址和 CSP');
    }
    args.push('--config', path.relative(cwd, testConfig).split(path.sep).join('/'));
  }
  args.push('--config', installerConfig);
  const route = { command: 'pnpm', cwd, args, target, artifactRoot, requiresReleaseNotes: true,
    cargo: { manifestPath: cargoManifest, buildDirectory } };
  if (target !== 'linux') return route;

  const triple = assertLinuxGnu(rustHostTriple(native));
  const { assertDependencyLocks } = await import(skillResource('rust.dependency-review', 'scripts/project_lock_policy.mjs').href);
  const { policy } = assertDependencyLocks(root, { rustTestManifests: [cargoManifest], guiRoot: path.relative(root, cwd) });
  args.push('--ci', '--no-sign', '--target', triple);
  if (policy === 'tracked') args.push('--', '--locked');
  return { ...route, triple, artifactPurpose: 'local-install-test', releaseCandidate: false, signingStatus: 'unsigned',
    deb: { projectRoot: root, cargoManifest, packageName: facts['debian-package-name'],
      rustSkills: fileURLToPath(new URL('../../', cargoResource)), keepValidName: true } };
}

function bundleReport(output) {
  const lines = stripVTControlCharacters(output).split(/\r?\n/u);
  const start = lines.findLastIndex(line => /^\s*Finished (?:\[[^\]]+\] )?\d+ bundles? at:\s*$/u.test(line));
  if (start < 0) return undefined;
  const paths = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^ {8,}\S/u.test(line)) break;
    if (!/ \(updater\)(?: \([^()]*\))?$/u.test(line)) paths.push(line.trim().replace(/ \([^()]*\)$/u, ''));
  }
  return paths;
}

function reportedFiles(paths, route, { name, extension }) {
  const matches = paths.filter(file => path.isAbsolute(file) && path.extname(file).toLowerCase() === extension);
  if (!matches.length) throw new Error('Tauri 未报告本次构建的 ' + name + ' 安装包');
  const root = fs.realpathSync(route.artifactRoot);
  return [...new Set(matches.map(file => {
    const entry = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!entry?.isFile() || !entry.size) throw new Error('Tauri 安装包缺失或不是非空普通文件：' + file);
    const actual = fs.realpathSync(file);
    const relative = path.relative(root, actual);
    const segments = relative.split(path.sep);
    if (path.isAbsolute(relative) || segments[0] === '..' || ![4, 5].includes(segments.length) ||
        (route.triple && (segments.length !== 5 || segments[0] !== route.triple)) ||
        segments.slice(-4, -1).join('/') !== 'release/bundle/' + name) {
      throw new Error('Tauri 安装包不在本次 Cargo 输出目录：' + file);
    }
    return actual;
  }))];
}

/** 仅从本次 Tauri bundler 的完成报告收集每种已选格式。 */
export function collectArtifacts({ route, stdout, stderr }, normalizeDeb = normalizeTauriDeb) {
  const paths = bundleReport(stderr) ?? bundleReport(stdout) ?? [];
  const files = bundles[route.target].flatMap(bundle => reportedFiles(paths, route, bundle));
  if (route.target !== 'linux') return files;
  return Promise.all(files.map(async file => {
    if (path.extname(file).toLowerCase() !== '.deb') return [file];
    const { output, artifactDirectory } = await normalizeDeb({ ...route.deb, input: file });
    return artifactDirectory ? [output, output + '.sha256', output + '.inspection.json'] : [output];
  })).then(groups => groups.flat());
}
