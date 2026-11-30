import fs from 'node:fs';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { sharedWorkspace } from '../../bifang-tauri-rust-core/scripts/workspace.mjs';
import { parseReleaseMetadataArray } from '../../desktop-test-gui-initialization-e2e/scripts/cargo-platforms.mjs';

const host = { darwin: 'macos', win32: 'windows' };
const bundles = { macos: { name: 'dmg', extension: '.dmg' }, windows: { name: 'nsis', extension: '.exe' } };

export function packageTargets({ root }) {
  const file = path.join(root, 'Cargo.toml');
  if (!fs.lstatSync(file, { throwIfNoEntry: false })?.isFile()) throw new Error('Tauri 项目缺少普通 Cargo.toml');
  return parseReleaseMetadataArray(fs.readFileSync(file, 'utf8'), 'target-platforms')
    .filter(target => Object.hasOwn(bundles, target) || target === 'linux');
}

export async function ship({ root, target, skillResource }) {
  const bundle = Object.hasOwn(bundles, target) ? bundles[target] : undefined;
  const { facts, members } = (await sharedWorkspace(skillResource)).workspace(root);
  if (!bundle || target !== host[process.platform] || !facts['target-platforms'].includes(target)) {
    throw new Error('Tauri 正式本机候选当前接入已选的 macOS DMG 或 Windows NSIS，需在对应宿主执行');
  }
  const member = members.find(pkg => pkg.name === facts['project-id'] + '_gui');
  if (!member) throw new Error('Tauri 成员缺失');
  const native = path.dirname(member.manifest_path);
  const cwd = path.resolve(root, facts['gui-root'] ?? facts['project-id'] + '_gui');
  const overlay = path.join(native, 'tauri.release.conf.json');
  if (!cwd.startsWith(root + path.sep) || !fs.lstatSync(path.join(cwd, 'package.json')).isFile() ||
      !fs.lstatSync(overlay).isFile()) throw new Error('Tauri 发布资源映射或前端清单缺失');
  const { resolveCargoDeviceTarget } = await import(skillResource('rust.core', 'scripts/cargo_device_config.mjs').href);
  const artifactRoot = resolveCargoDeviceTarget({ projectRoot: root, manifestPath: member.manifest_path });
  const config = path.relative(cwd, overlay).split(path.sep).join('/');
  return { command: 'pnpm', cwd, args: ['exec', 'tauri', 'build', '--bundles', bundle.name, '--config', config], target,
    artifactRoot };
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

/** 仅从本次 Tauri bundler 的完成报告收集目标安装包。 */
export function collectArtifacts({ route, stdout, stderr }) {
  const { name, extension } = bundles[route.target];
  const paths = (bundleReport(stderr) ?? bundleReport(stdout) ?? [])
    .filter(file => path.isAbsolute(file) && path.extname(file).toLowerCase() === extension);
  if (!paths.length) throw new Error('Tauri 未报告本次构建的 ' + name + ' 安装包');
  const root = fs.realpathSync(route.artifactRoot);
  return [...new Set(paths.map(file => {
    const entry = fs.lstatSync(file, { throwIfNoEntry: false });
    if (!entry?.isFile() || !entry.size) throw new Error('Tauri 安装包缺失或不是非空普通文件：' + file);
    const actual = fs.realpathSync(file);
    const relative = path.relative(root, actual);
    const segments = relative.split(path.sep);
    if (path.isAbsolute(relative) || segments[0] === '..' || ![4, 5].includes(segments.length) ||
        segments.slice(-4, -1).join('/') !== 'release/bundle/' + name) {
      throw new Error('Tauri 安装包不在本次 Cargo 输出目录：' + file);
    }
    return actual;
  }))];
}
