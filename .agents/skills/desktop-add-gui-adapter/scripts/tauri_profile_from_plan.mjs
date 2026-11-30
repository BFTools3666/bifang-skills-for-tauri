import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const TAURI_DESKTOP_CAPABILITIES = Object.freeze({
  system_tray: 'tauri.system-tray',
  system_notification: 'tauri.system-notifications',
  autostart: 'tauri.autostart',
  about_page: 'tauri.about',
  sponsor_page: 'tauri.sponsor',
  single_instance: 'tauri.single-instance',
  deep_link: 'tauri.deep-link',
  global_shortcut: 'tauri.global-shortcut',
});

export function profileFromPlan(plan, sidebarMode = 'detailed') {
  if (!plan || plan.schemaVersion !== 1 || plan.focus || !Array.isArray(plan.steps)) {
    throw new Error('需要完整的 bifang-harness plan，请省略 --focus');
  }
  if (!['compact', 'detailed'].includes(sidebarMode)) throw new Error('sidebar-mode 请选择 compact 或 detailed');
  const active = new Set(plan.steps.map(step => step.id));
  if (!active.has('tauri.adapter')) throw new Error('计划没有 Tauri 适配器');
  if (active.has('tauri.deep-link') && !active.has('tauri.single-instance')) {
    throw new Error('Tauri 深链接需要单实例');
  }
  const fields = Object.entries(TAURI_DESKTOP_CAPABILITIES).map(([field, capability]) =>
    [field, active.has(capability) ? 'enabled' : 'disabled']);
  return Object.fromEntries([...fields, ['sidebar_mode', sidebarMode]]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const { values } = parseArgs({ options: {
      plan: { type: 'string' }, 'sidebar-mode': { type: 'string' },
    } });
    if (!values.plan) throw new Error('需要 --plan <文件>');
    const profile = profileFromPlan(JSON.parse(fs.readFileSync(values.plan, 'utf8')), values['sidebar-mode']);
    const lines = Object.entries(profile).map(([field, value]) => `${field}: ${value}`);
    const blocks = ['```gui-initialization-config', ...lines, '```', ''];
    if (profile.global_shortcut === 'enabled') {
      blocks.push('```gui-global-shortcut-contract', JSON.stringify({ schemaVersion: 1, actions: [] }, null, 2), '```', '');
    }
    process.stdout.write(blocks.join('\n'));
  } catch (error) {
    process.stderr.write(`Tauri profile: ${error.message}\n`);
    process.exitCode = 1;
  }
}
