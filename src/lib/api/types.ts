export const BROWSER_RETRY_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const MAX_RESPONSE_BYTES = 4 * 1024 * 1024;
export const DEFAULT_ARTICLE_MAX_BYTES = 1 * 1024 * 1024;
export const MAX_TRANSCRIPT_BYTES = 512 * 1024;
export const MAX_JSON_BODY_BYTES = 128 * 1024;

export class ArticleExtractHttpError extends Error {
  readonly status: number;
  readonly retryAfterSeconds?: number;

  constructor(status: number, message: string, retryAfterSeconds?: number) {
    super(message);
    this.name = 'ArticleExtractHttpError';
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const RATE_LIMIT_GENERAL = { windowMs: 60_000, limit: 65 } as const;
export const RATE_LIMIT_FEED_FORCE = { windowMs: 60_000, limit: 6 } as const;

export const RATE_LIMIT_FALLBACK_GENERAL = { windowMs: 60_000, limit: 30 } as const;
export const RATE_LIMIT_FALLBACK_FEED_FORCE = { windowMs: 60_000, limit: 3 } as const;

export interface ExtractedArticlePayload {
  paragraphs: string[];
  headingIndexes: number[];
  ogImage?: string;
  unavailable?: boolean;
  blockedWall?: boolean;
  optOut?: boolean;
}

export interface ApiResult {
  status: number;
  headers?: Record<string, string>;
  body: unknown;
  kind: 'json' | 'text' | 'bytes' | 'empty';
}

export interface PublicFetchOptions extends RequestInit {
  httpsOnly?: boolean;
  onRedirect?: (nextUrl: string) => void;
}

export interface ApiRuntimeDeps {
  fetchPublic: (url: string, init?: PublicFetchOptions) => Promise<Response>;
  readPublicText: (
    response: Response,
    maxBytes?: number,
    options?: { truncateOnLimit?: boolean },
  ) => Promise<string>;
  extractArticle?: (
    response: Response,
    finalUrl: string,
    articleTitle?: string,
  ) => Promise<ExtractedArticlePayload>;
  diagnosticsEnabled?: boolean;
  optOutDomainsCsv?: string;
}

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

export interface RateLimiter {
  check(key: string, now?: number): Promise<RateLimitDecision> | RateLimitDecision;
}
