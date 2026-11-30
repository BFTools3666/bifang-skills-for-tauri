const stageOptions = {
  dev: 'devBaseUrl',
  test: 'testBaseUrl',
  beta: 'betaBaseUrl',
  release: 'releaseBaseUrl',
};
export const backendOptionKeys = ['serverMode', ...Object.values(stageOptions)];

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);
const baseCsp = "default-src 'self'; connect-src ipc: http://ipc.localhost";
const styleCsp = "; style-src 'self' 'unsafe-inline'";

function parseBaseUrl(value, key, requireHttps) {
  if (value === undefined || value === '') return undefined;
  const validText = typeof value === 'string' && /^https?:\/\//iu.test(value) && !/[\s"'#?\\]/u.test(value);
  const url = validText && URL.canParse(value) ? new URL(value) : null;
  if (!url || url.username || url.password || !/^(?:[a-z0-9.-]+|\[[a-f0-9:]+\])$/iu.test(url.hostname)) {
    throw new Error(key + ' 应为无凭据、查询参数或片段的 HTTP(S) 地址');
  }
  if (requireHttps && url.protocol !== 'https:' && !loopback.has(url.hostname)) {
    throw new Error(key + ' 的远端地址须使用 HTTPS');
  }
  return url.href.replace(/\/+$/u, '');
}

export function validateBackendOptions({ options = {}, plan }) {
  const { serverMode = 'none' } = options;
  if (!['none', 'create', 'existing'].includes(serverMode)) {
    throw new Error('Tauri serverMode 请选择 none、create 或 existing');
  }
  if (serverMode === 'create' && !plan.steps.some(step => step.id === 'go-server.adapter')) {
    throw new Error('Tauri serverMode=create 需要选择 go-server.adapter');
  }
  const baseUrls = {};
  for (const [stage, key] of Object.entries(stageOptions)) {
    const value = options[key] === undefined && stage === 'dev' && serverMode === 'create'
      ? 'http://127.0.0.1:8080'
      : options[key];
    const url = parseBaseUrl(value, key, stage === 'beta' || stage === 'release');
    if (url) baseUrls[stage] = url;
  }
  if (serverMode === 'none' && Object.keys(baseUrls).length) {
    throw new Error('Tauri serverMode=none 不能配置服务地址');
  }
  if (serverMode !== 'none' && !baseUrls.dev) throw new Error('Tauri 后端接线需要 devBaseUrl');
  return { serverMode, baseUrls };
}

function contentSecurityPolicy(...addresses) {
  const origins = new Set(addresses.filter(Boolean).map(address => new URL(address).origin));
  return [baseCsp, ...origins].join(' ') + styleCsp;
}

export function backendSecurity({ dev, test, beta, release }) {
  return {
    csp: contentSecurityPolicy(beta, release),
    ...(dev ? { devCsp: contentSecurityPolicy(dev, test, beta, release) } : {}),
  };
}
