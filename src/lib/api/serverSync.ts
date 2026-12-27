import express from 'express';
import { SYNC_MAX_DOCUMENT_BYTES } from '../storage/deviceSync.ts';
import type { SyncHostStore } from './syncHostStore.ts';

function isRfc1918Host(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part))) return false;
  const [first, second] = parts.map(Number);
  if (parts.some(part => Number(part) > 255)) return false;
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

/**
 * Origins allowed to call `/api/sync/document` cross-origin: localhost /
 * loopback (incl. the Capacitor `https://localhost` origin) and plain-HTTP
 * RFC1918 LAN peers. HTTPS origins outside the LAN are never allowed.
 */
export function isAllowedSyncOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (url.protocol !== 'http:') return false;
  return isRfc1918Host(host);
}

/** True for RFC1918 IPv4 addresses (10.*, 172.16-31.*, 192.168.*). */
export function isRfc1918Address(address: string): boolean {
  return isRfc1918Host(address);
}

/** RFC1918 addresses first, original order preserved within each group, so
 *  peer devices pick a LAN address before VPN/Docker/CGNAT candidates. */
export function sortLanAddresses(addresses: string[]): string[] {
  return [
    ...addresses.filter(isRfc1918Address),
    ...addresses.filter(address => !isRfc1918Address(address)),
  ];
}

/** `http://<RFC1918-address>:<port>` entries for CSP `connect-src`, so peer
 *  devices on the LAN can reach the sync document. Non-RFC1918 addresses
 *  (public, VPN, CGNAT) are never added. */
export function lanSyncConnectSrc(addresses: string[], port: number): string[] {
  const seen = new Set<string>();
  const entries: string[] = [];
  for (const address of addresses) {
    if (!isRfc1918Address(address) || seen.has(address)) continue;
    seen.add(address);
    entries.push(`http://${address}:${port}`);
  }
  return entries;
}

function setSyncCorsHeaders(res: express.Response, origin: string): void {
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Vary', 'Origin');
}

export function registerSyncRoutes(
  app: express.Express,
  deps: {
    syncHostStore: SyncHostStore;
    lanAddressesProvider: () => string[];
    port: number;
  },
): void {
  const { syncHostStore, lanAddressesProvider, port } = deps;

  app.post('/api/sync/enable', express.json({ limit: '16kb' }), (req, res) => {
    const token = (req.body as { token?: unknown } | undefined)?.token;
    if (typeof token !== 'string' || !syncHostStore.enable(token)) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(400).json({ error: 'Ungültiger Sync-Token.' });
      return;
    }
    const lanAddresses = sortLanAddresses(lanAddressesProvider());
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, lanAddresses, port });
  });

  app.post('/api/sync/disable', express.json({ limit: '16kb' }), (req, res) => {
    const token = (req.body as { token?: unknown } | undefined)?.token;
    if (typeof token !== 'string' || !syncHostStore.disable(token)) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(403).json({ error: 'Sync war nicht aktiv oder Token falsch.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.use('/api/sync/document', (req, res, next) => {
    const origin = req.headers.origin;
    if (req.method === 'OPTIONS') {
      if (!isAllowedSyncOrigin(origin)) {
        res.status(403).json({ error: 'Origin nicht erlaubt.' });
        return;
      }
      setSyncCorsHeaders(res, origin as string);
      res.setHeader('Access-Control-Max-Age', '600');
      res.status(204).end();
      return;
    }
    if (isAllowedSyncOrigin(origin)) setSyncCorsHeaders(res, origin as string);
    next();
  });

  app.get('/api/sync/document', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (!syncHostStore.isEnabled()) {
      res.status(503).json({ error: 'Sync-Ziel ist auf diesem Gerät nicht eingeschaltet.' });
      return;
    }
    if (!syncHostStore.authorized(req.headers.authorization)) {
      res.status(401).json({ error: 'Nicht berechtigt.' });
      return;
    }
    res.json(syncHostStore.getDocument() ?? { empty: true });
  });

  app.put(
    '/api/sync/document',
    express.json({ limit: `${SYNC_MAX_DOCUMENT_BYTES}b` }),
    (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (!syncHostStore.isEnabled()) {
        res.status(503).json({ error: 'Sync-Ziel ist auf diesem Gerät nicht eingeschaltet.' });
        return;
      }
      if (!syncHostStore.authorized(req.headers.authorization)) {
        res.status(401).json({ error: 'Nicht berechtigt.' });
        return;
      }
      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ error: 'Ungültiges Sync-Dokument.' });
        return;
      }
      const ok = syncHostStore.putDocument(JSON.stringify(req.body));
      if (!ok) {
        res.status(400).json({ error: 'Ungültiges oder zu großes Sync-Dokument.' });
        return;
      }
      res.json({ ok: true });
    },
  );
}
