const baseCsp = "default-src 'self'; connect-src ipc: http://ipc.localhost";
const styleCsp = "; style-src 'self' 'unsafe-inline'";

function toOrigins(addresses) {
  return new Set(addresses.filter(Boolean).map(address => new URL(address).origin));
}

export function contentSecurityPolicy(...addresses) {
  const origins = toOrigins(addresses);
  return [baseCsp, ...origins].join(' ') + styleCsp;
}

/** 增量同步 CSP 的 connect-src 后端来源，保留用户自定义的 img-src 等其他策略与非后端来源。 */
export function mergeContentSecurityPolicy(existing, previousAddresses, nextAddresses) {
  if (typeof existing !== 'string' || !existing.trim()) {
    return contentSecurityPolicy(...nextAddresses);
  }
  const previousOrigins = toOrigins(previousAddresses);
  const nextOrigins = toOrigins(nextAddresses);
  const directives = existing.split(';').map(part => part.trim()).filter(Boolean);
  let hasConnect = false;
  const merged = directives.map(directive => {
    const tokens = directive.split(/\s+/u).filter(Boolean);
    if (tokens[0]?.toLowerCase() !== 'connect-src') return directive;
    hasConnect = true;
    const retained = tokens.slice(1).filter(token => !previousOrigins.has(token) || nextOrigins.has(token));
    for (const origin of nextOrigins) {
      if (!retained.includes(origin)) retained.push(origin);
    }
    return ['connect-src', ...retained].join(' ');
  });
  if (!hasConnect) {
    merged.push(['connect-src', 'ipc:', 'http://ipc.localhost', ...nextOrigins].join(' '));
  }
  return merged.join('; ');
}

/** 正式包只放行 beta/release 地址，开发 CSP 额外放行 dev/test 地址。 */
export function backendSecurity({ dev, test, beta, release }, existing = {}, previous = {}) {
  const prevProd = [previous.beta, previous.release];
  const prevDev = [previous.dev, previous.test, previous.beta, previous.release];
  return {
    csp: mergeContentSecurityPolicy(existing.csp, prevProd, [beta, release]),
    ...(dev ? { devCsp: mergeContentSecurityPolicy(existing.devCsp, prevDev, [dev, test, beta, release]) } : {}),
  };
}
