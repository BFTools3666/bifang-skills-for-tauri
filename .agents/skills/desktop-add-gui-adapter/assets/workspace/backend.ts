declare const __BIFANG_API_BASE_URL__: string | null;

function parseBackendAddress(value: string | null): string | null {
  if (value === null) return null;
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('后端地址须为无凭据、查询参数或片段的 HTTP(S) 地址');
  }
  return url.href.replace(/\/+$/u, '');
}

export const backendConfig = Object.freeze({ baseUrl: parseBackendAddress(__BIFANG_API_BASE_URL__) });

/** 向配置的后端发送相对路径请求，保持地址前缀并禁止重定向。 */
export async function requestBackend(endpoint: string, init?: RequestInit): Promise<Response> {
  if (!backendConfig.baseUrl) throw new Error('当前阶段尚未配置后端地址');
  if (!endpoint || endpoint !== endpoint.trim() || /^(?:[a-z][a-z\d+.-]*:|\/\/)|[\s\\]/iu.test(endpoint)) {
    throw new Error('后端请求应使用相对路径');
  }
  const base = new URL(backendConfig.baseUrl + '/');
  const url = new URL(endpoint.replace(/^\//u, ''), base);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) {
    throw new Error('后端请求超出配置的地址前缀');
  }
  return fetch(url, { ...init, redirect: 'error' });
}
