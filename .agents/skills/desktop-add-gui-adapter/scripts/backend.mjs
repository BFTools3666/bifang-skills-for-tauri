const baseCsp = "default-src 'self'; connect-src ipc: http://ipc.localhost";
const styleCsp = "; style-src 'self' 'unsafe-inline'";

export function contentSecurityPolicy(...addresses) {
  const origins = new Set(addresses.filter(Boolean).map(address => new URL(address).origin));
  return [baseCsp, ...origins].join(' ') + styleCsp;
}

/** 正式包只放行 beta/release 地址，开发 CSP 额外放行 dev/test 地址。 */
export function backendSecurity({ dev, test, beta, release }) {
  return {
    csp: contentSecurityPolicy(beta, release),
    ...(dev ? { devCsp: contentSecurityPolicy(dev, test, beta, release) } : {}),
  };
}
