import { TAURI_DESKTOP_CAPABILITIES } from './tauri_profile_from_plan.mjs';

export function detect({ technologies, configPaths, cargoFacts, files }) {
  if (!technologies.has('Tauri')) return null;
  const configPath = configPaths.tauri;
  files.mark('Cargo.toml');
  const profile = files.readText('docs/GUI_APP_PROFILE.md');
  const block = profile?.match(/```gui-initialization-config[ \t]*\r?\n([\s\S]*?)\r?\n```/u)?.[1] ?? '';
  const selection = new Set(['tauri.adapter']);
  for (const [, field] of block.matchAll(/^([a-z_]+)\s*[:=]\s*enabled\s*$/gmu)) {
    if (Object.hasOwn(TAURI_DESKTOP_CAPABILITIES, field)) selection.add(TAURI_DESKTOP_CAPABILITIES[field]);
  }
  const reason = !cargoFacts.interfaces.includes('gui') || !configPath
    ? '需要 Harness Cargo 工作区接口元数据及宿主配置'
    : profile === null ? '缺少 docs/GUI_APP_PROFILE.md 中的 Tauri 桌面配置' : undefined;
  return { selection: [...selection], targets: cargoFacts.platforms, ...(reason ? { reason } : {}) };
}
