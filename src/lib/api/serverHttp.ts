import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib';
import type { ApiResult } from './index.ts';

const gzipAsync = promisify(gzip);
const brotliAsync = promisify(brotliCompress);

const MIME_BY_EXT: Record<string, string> = {
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

const MAX_COMPRESSED_CACHE = 120;

async function sendJson(
  req: express.Request,
  res: express.Response,
  payload: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  const body = JSON.stringify(payload);
  const acceptEncoding = req.get('accept-encoding') || '';
  if (status === 200 && body.length >= 1024 && /\bgzip\b/i.test(acceptEncoding)) {
    const compressed = await gzipAsync(Buffer.from(body, 'utf8'), { level: 5 });
    res
      .status(status)
      .setHeader('Content-Type', 'application/json; charset=utf-8')
      .setHeader('Content-Encoding', 'gzip')
      .setHeader('Vary', 'Accept-Encoding')
      .send(compressed);
    return;
  }
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8').send(body);
}

export async function sendApiResult(req: express.Request, res: express.Response, result: ApiResult) {
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      res.setHeader(k, v);
    }
  }
  if (result.kind === 'empty') {
    res.sendStatus(result.status);
    return;
  }
  if (result.kind === 'text') {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.status(result.status).type('text/plain').send(String(result.body ?? ''));
    return;
  }
  if (result.kind === 'bytes') {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const bytes = result.body instanceof Uint8Array ? result.body : new Uint8Array(0);
    res.status(result.status).send(Buffer.from(bytes));
    return;
  }
  await sendJson(req, res, result.body, result.status);
}

function cacheControlForPath(urlPath: string): string {
  if (urlPath.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (
    urlPath === '/'
    || urlPath === '/index.html'
    || urlPath === '/sw.js'
    || urlPath === '/manifest.webmanifest'
    || urlPath === '/version.json'
  ) {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

function indexStaticFiles(rootDir: string): Map<string, string> {
  const files = new Map<string, string>();
  const resolvedRoot = path.resolve(rootDir);
  const walk = (dir: string) => {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const relUrl = `/${path.relative(resolvedRoot, fullPath).replaceAll(path.sep, '/')}`;
        files.set(relUrl, fullPath);
      }
    }
  };
  walk(resolvedRoot);
  return files;
}

export function serveStaticProduction(app: express.Express, distPath: string): void {
  const resolvedDist = path.resolve(distPath);
  const staticFiles = indexStaticFiles(resolvedDist);
  const compressedCache = new Map<string, { mtimeMs: number; data: Buffer }>();

  const serveCompressedFile = async (
    req: express.Request,
    res: express.Response,
    resolvedFile: string,
    urlPath: string,
  ): Promise<boolean> => {
    const ext = path.extname(resolvedFile).toLowerCase();
    const contentType = MIME_BY_EXT[ext];
    if (!contentType) return false;
    const acceptEncoding = req.get('accept-encoding') || '';
    const encoding = /\bbr\b/i.test(acceptEncoding)
      ? 'br'
      : /\bgzip\b/i.test(acceptEncoding)
        ? 'gzip'
        : null;
    if (!encoding) return false;

    let stat: fs.Stats;
    try {
      stat = await fs.promises.stat(resolvedFile);
    } catch {
      return false;
    }
    if (!stat.isFile() || stat.size < 512 || stat.size > 2 * 1024 * 1024) return false;

    const cacheKey = `${resolvedFile}|${encoding}`;
    let entry = compressedCache.get(cacheKey);
    if (!entry || entry.mtimeMs !== stat.mtimeMs) {
      const raw = await fs.promises.readFile(resolvedFile);
      const compressed = encoding === 'br'
        ? await brotliAsync(raw, {
            params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 5 },
          })
        : await gzipAsync(raw, { level: 6 });
      if (compressedCache.has(cacheKey)) compressedCache.delete(cacheKey);
      entry = { mtimeMs: stat.mtimeMs, data: compressed };
      compressedCache.set(cacheKey, entry);
      while (compressedCache.size > MAX_COMPRESSED_CACHE) {
        const oldest = compressedCache.keys().next().value;
        if (oldest === undefined) break;
        compressedCache.delete(oldest);
      }
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Encoding', encoding);
    res.setHeader('Vary', 'Accept-Encoding');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', cacheControlForPath(urlPath));
    if (req.method === 'HEAD') {
      res.setHeader('Content-Length', String(entry.data.length));
      res.status(200).end();
    } else {
      res.status(200).send(entry.data);
    }
    return true;
  };

  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      next();
      return;
    }
    const urlKey = decodedPath === '/' ? '/index.html' : decodedPath;
    const resolvedFile = staticFiles.get(urlKey);
    if (!resolvedFile) {
      next();
      return;
    }
    void serveCompressedFile(req, res, resolvedFile, urlKey).then(
      (served) => {
        if (!served) next();
      },
      () => next(),
    );
  });

  app.use(express.static(resolvedDist, {
    setHeaders: (res, filePath) => {
      const rel = `/${path.relative(resolvedDist, filePath).replaceAll(path.sep, '/')}`;
      res.setHeader('Cache-Control', cacheControlForPath(rel));
    },
  }));

  const indexPath = staticFiles.get('/index.html') ?? path.join(resolvedDist, 'index.html');
  app.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).json({ error: 'Not found' });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    void serveCompressedFile(req, res, indexPath, '/index.html').then(
      (served) => {
        if (!served) {
          res.setHeader('Cache-Control', 'no-cache');
          res.sendFile(indexPath);
        }
      },
      () => {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexPath);
      },
    );
  });
}
