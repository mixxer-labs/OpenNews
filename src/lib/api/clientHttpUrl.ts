const ALLOWED_PORTS = new Set(['', '80', '443', '8080', '8443']);
const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.home.arpa',
  '.localdomain',
];

const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPublicIpv4(host: string): boolean {
  const match = IPV4_RE.exec(host);
  if (!match) return false;
  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  if (octets.some(o => o > 255)) return false;
  const [a, b, c] = octets;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return false; // Link-local 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return false; // RFC1918 172.16.0.0/12
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false; // 192.0.0.0/24, TEST-NET-1
  if (a === 192 && b === 168) return false; // RFC1918 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return false; // Benchmarking 198.18.0.0/15
  if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3
  if (a >= 224) return false; // Multicast & reserved 224.0.0.0/4+
  return true;
}

function isPublicIpv6(host: string): boolean {
  const lower = host.toLowerCase();
  if (lower.includes('.')) return false; // Block IPv4-mapped/embedded IPv6 forms (e.g. ::ffff:127.0.0.1)
  const firstGroup = lower.split(':')[0];
  if (!/^[0-9a-f]{1,4}$/.test(firstGroup)) return false;
  const first = Number.parseInt(firstGroup, 16);
  // Allow only global unicast 2000::/3 (first hextet 0x2000..0x3fff)
  return first >= 0x2000 && first <= 0x3fff;
}

/**
 * Lightweight browser-side HTTP(S) URL safety check without bundling `ipaddr.js`.
 * Server-side SSRF validation (`publicHttpUrl.ts` / `publicHttp.ts`) remains unchanged.
 */
export function isSafeClientHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
    if (!ALLOWED_PORTS.has(url.port)) return false;
    const rawHost = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!rawHost || rawHost.includes('..')) return false;
    const host = rawHost.replace(/\.$/, '');
    if (!host) return false;
    if (host.includes(':')) return isPublicIpv6(host);
    if (IPV4_RE.test(host)) return isPublicIpv4(host);
    if (host === 'localhost') return false;
    const labels = host.split('.');
    if (labels.length < 2 || labels.some(label => !label)) return false;
    return !BLOCKED_HOST_SUFFIXES.some(suffix => host.endsWith(suffix));
  } catch {
    return false;
  }
}

export function publicClientHttpUrl(value: string): string | null {
  if (!isSafeClientHttpUrl(value)) return null;
  const url = new URL(value);
  url.hash = '';
  return url.toString();
}
