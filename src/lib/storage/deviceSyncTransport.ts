import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { fromBase64Url, toBase64Url } from './base64';
import { parseSyncDocument, serializeSyncDocument, stripSyncSecrets } from './deviceSyncCodec';
import type { SyncDocument, SyncPeer } from './syncTypes';

export const PAIRING_PREFIX = 'OPENNEWS-SYNC1:';

export function createPairingPayload(peer: SyncPeer): string {
  const json = JSON.stringify({ v: 1, url: peer.url, token: peer.token, name: peer.deviceName ?? '', addedAt: peer.addedAt });
  return PAIRING_PREFIX + toBase64Url(new TextEncoder().encode(json));
}

export function parsePairingPayload(text: string): SyncPeer | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith(PAIRING_PREFIX)) return null;
  try {
    const bytes = fromBase64Url(trimmed.slice(PAIRING_PREFIX.length));
    const data = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    if (data.v !== 1 || typeof data.url !== 'string' || typeof data.token !== 'string') return null;
    const url = data.url.replace(/\/+$/, '');
    const parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) return null;
    if (!/^[\w-]{16,}$/.test(data.token)) return null;
    return {
      url,
      token: data.token,
      deviceName: typeof data.name === 'string' && data.name ? data.name.slice(0, 60) : undefined,
      addedAt: typeof data.addedAt === 'number' ? data.addedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function createPairingToken(randomBytes: (n: number) => Uint8Array): string {
  return Array.from(randomBytes(16), b => b.toString(16).padStart(2, '0')).join('');
}

const NATIVE_SYNC_TIMEOUT_MS = 10_000;

export interface SyncHttpTransport {
  isNativePlatform: () => boolean;
  get: typeof CapacitorHttp.get;
  put: typeof CapacitorHttp.put;
}

const defaultSyncHttpTransport: SyncHttpTransport = {
  isNativePlatform: () => Capacitor.isNativePlatform(),
  get: options => CapacitorHttp.get(options),
  put: options => CapacitorHttp.put(options),
};

let syncHttpTransportOverride: SyncHttpTransport | null = null;

export function setSyncHttpTransportForTests(transport: SyncHttpTransport | null): void {
  syncHttpTransportOverride = transport;
}

function isRfc1918Host(host: string): boolean {
  const parts = host.split('.');
  if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part))) return false;
  const nums = parts.map(Number);
  if (nums.some(n => n > 255)) return false;
  const [first, second] = nums;
  return first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
}

/** True for validated loopback (`localhost`, `127.0.0.1`, `::1`) or plain-HTTP RFC1918 LAN sync URLs without credentials. */
export function isLocalSyncTargetUrl(rawUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return false;
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
  if (url.protocol !== 'http:') return false;
  return isRfc1918Host(host);
}

function abortError(signal: AbortSignal): Error {
  return signal.reason instanceof Error
    ? signal.reason
    : new DOMException('The operation was aborted.', 'AbortError');
}

function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError(signal));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError(signal));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

function buildSyncDocumentUrl(peer: SyncPeer): string {
  return `${peer.url.replace(/\/+$/, '')}/api/sync/document`;
}

function responseDataToText(data: unknown): string {
  if (typeof data === 'string') return data;
  if (data === null || data === undefined) return '';
  return JSON.stringify(data);
}

export async function fetchSyncDocument(peer: SyncPeer, signal?: AbortSignal): Promise<SyncDocument | null> {
  const url = buildSyncDocumentUrl(peer);
  const transport = syncHttpTransportOverride ?? defaultSyncHttpTransport;
  if (transport.isNativePlatform()) {
    if (!isLocalSyncTargetUrl(url)) throw new Error('sync-invalid-url');
    if (signal?.aborted) throw abortError(signal);
    const response = await raceWithAbort(
      transport.get({
        url,
        headers: { Authorization: `Bearer ${peer.token}` },
        responseType: 'text',
        disableRedirects: true,
        connectTimeout: NATIVE_SYNC_TIMEOUT_MS,
        readTimeout: NATIVE_SYNC_TIMEOUT_MS,
      }),
      signal,
    );
    if (response.status < 200 || response.status >= 300) throw new Error(`sync-http-${response.status}`);
    return parseSyncDocument(responseDataToText(response.data));
  }
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${peer.token}` },
    signal,
  });
  if (!response.ok) throw new Error(`sync-http-${response.status}`);
  const text = await response.text();
  return parseSyncDocument(text);
}

export async function pushSyncDocument(peer: SyncPeer, doc: SyncDocument): Promise<boolean> {
  const url = buildSyncDocumentUrl(peer);
  const body = serializeSyncDocument(stripSyncSecrets(doc));
  const transport = syncHttpTransportOverride ?? defaultSyncHttpTransport;
  if (transport.isNativePlatform()) {
    if (!isLocalSyncTargetUrl(url)) throw new Error('sync-invalid-url');
    const response = await transport.put({
      url,
      headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' },
      data: body,
      disableRedirects: true,
      connectTimeout: NATIVE_SYNC_TIMEOUT_MS,
      readTimeout: NATIVE_SYNC_TIMEOUT_MS,
    });
    return response.status >= 200 && response.status < 300;
  }
  const response = await fetch(url, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${peer.token}`, 'Content-Type': 'application/json' },
    body,
  });
  return response.ok;
}

export interface SyncHostingInfo {
  lanAddresses: string[];
  port: number;
}

export async function enableSyncHosting(peer: Omit<SyncPeer, 'addedAt'>): Promise<SyncHostingInfo | null> {
  const response = await fetch(`${peer.url}/api/sync/enable`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: peer.token }),
  });
  if (!response.ok) return null;
  try {
    const data = (await response.json()) as Record<string, unknown>;
    return {
      lanAddresses: Array.isArray(data.lanAddresses) ? data.lanAddresses.filter((a): a is string => typeof a === 'string') : [],
      port: typeof data.port === 'number' ? data.port : 3000,
    };
  } catch {
    return { lanAddresses: [], port: 3000 };
  }
}

export async function disableSyncHosting(peer: Omit<SyncPeer, 'addedAt'>): Promise<boolean> {
  try {
    const response = await fetch(`${peer.url}/api/sync/disable`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: peer.token }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
