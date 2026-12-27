/**
 * Geräte-Abgleich ohne Cloud (Issue #273).
 *
 * Re-export barrel over:
 * - `syncTypes.ts` (types & constants)
 * - `deviceSyncBuild.ts` (local snapshot & ledger derivation)
 * - `deviceSyncMerge.ts` (LWW merge & state materialization)
 * - `deviceSyncCodec.ts` (strict sanitization, parse/serialize, secret stripping)
 * - `deviceSyncTransport.ts` (QR pairing & loopback/RFC1918 LAN HTTP transport)
 */

export {
  SYNC_DOCUMENT_KIND,
  SYNC_DOCUMENT_VERSION,
  SYNC_LEDGER_STORAGE_KEY,
  SYNC_MAX_DOCUMENT_BYTES,
  SYNC_MAX_LIKED_ARTICLES,
  SYNC_MAX_QUEUE_ARTICLES,
  SYNC_MAX_READ_ARTICLES,
  SYNC_SETTINGS_STORAGE_KEY,
  SYNC_TOMBSTONE_TTL_MS,
  createDeviceId,
  createSyncLedger,
} from './syncTypes';
export type {
  MaterializedSyncState,
  SyncConflict,
  SyncDocument,
  SyncEntry,
  SyncFlags,
  SyncLedger,
  SyncLedgerEntry,
  SyncPeer,
  SyncSection,
  SyncSetEntry,
  SyncSettings,
  SyncStamp,
  SyncStateInput,
  SyncWeightEntries,
  SyncWeightMapKey,
  SyncWeights,
} from './syncTypes';
export { buildLocalSyncDocument, ledgerFromDocument, syncWinner } from './deviceSyncBuild';
export { materializeSyncDocument, mergeSyncDocuments } from './deviceSyncMerge';
export {
  parseSyncDocument,
  sanitizeSyncDocument,
  sanitizeSyncSource,
  serializeSyncDocument,
  stripSyncSecrets,
} from './deviceSyncCodec';
export {
  PAIRING_PREFIX,
  createPairingPayload,
  createPairingToken,
  disableSyncHosting,
  enableSyncHosting,
  fetchSyncDocument,
  isLocalSyncTargetUrl,
  parsePairingPayload,
  pushSyncDocument,
  setSyncHttpTransportForTests,
} from './deviceSyncTransport';
export type { SyncHostingInfo, SyncHttpTransport } from './deviceSyncTransport';
