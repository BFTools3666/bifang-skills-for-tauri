import type { invoke as tauriInvoke } from '@tauri-apps/api/core';

/** 首次渲染前同步原生标题。系统语言不写入用户偏好。 */
export async function restoreLanguage(saved: string | null, invoke: typeof tauriInvoke) {
  const language = saved === 'zh' || saved === 'en'
    ? saved
    : await invoke<string>('get_system_locale').catch(() => 'en');
  await invoke('set_interface_language', { language }).catch(error => {
    console.warn('启动时未能同步原生界面语言', error);
  });
  return language;
}
