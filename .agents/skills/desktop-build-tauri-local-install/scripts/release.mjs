import fs from 'node:fs';
import path from 'node:path';
import { sharedWorkspace } from '../../bifang-tauri-rust-core/scripts/workspace.mjs';

const host = { darwin: 'macos', win32: 'windows' };
const bundles = { macos: 'dmg', windows: 'nsis' };

export async function ship({ root, target, skillResource }) {
  const { facts, members } = (await sharedWorkspace(skillResource)).workspace(root);
  if (!bundles[target] || target !== host[process.platform] || !facts['target-platforms'].includes(target)) {
    throw new Error('Tauri 正式本机候选当前接入已选的 macOS DMG 或 Windows NSIS，需在对应宿主执行');
  }
  const member = members.find(pkg => pkg.name === facts['project-id'] + '_gui');
  if (!member) throw new Error('Tauri 成员缺失');
  const native = path.dirname(member.manifest_path);
  const cwd = path.resolve(root, facts['gui-root'] ?? facts['project-id'] + '_gui');
  const overlay = path.join(native, 'tauri.release.conf.json');
  if (!cwd.startsWith(root + path.sep) || !fs.lstatSync(path.join(cwd, 'package.json')).isFile() ||
      !fs.lstatSync(overlay).isFile()) throw new Error('Tauri 发布资源映射或前端清单缺失');
  return { command: 'pnpm', cwd, args: ['exec', 'tauri', 'build', '--bundles', bundles[target], '--config', overlay], target };
}
