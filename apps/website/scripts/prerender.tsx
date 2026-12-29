import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadEnv } from 'vite';

Object.assign(process.env, loadEnv('production', process.cwd(), 'VITE_'));

const { renderDocument } = await import('../src/document');
const { alternateRoutes, canonicalFor, routes } = await import('../src/content/meta');
const { buildAtomFeedXml, changelogEntries } = await import('../src/content/changelog');
const { productData } = await import('../src/content/productData');
const { isPreview, site } = await import('../src/content/site');
const paths = Object.keys(routes) as Array<keyof typeof routes>;
const output = 'dist';
const template = await readFile(join(output, 'index.html'), 'utf8');

for (const path of paths) {
  const directory = path === '/' || path === '/404' ? output : join(output, path.slice(1));
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, path === '/404' ? '404.html' : 'index.html'), renderDocument(template, path));
}

const escapeXml = (url: string) => url.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const lastmod = productData.latestReleaseDate;
const sitemapEntries = isPreview
  ? []
  : paths.flatMap((path) => {
      const loc = canonicalFor(path);
      if (!loc) return [];
      const alt = alternateRoutes[path];
      const altLoc = alt ? canonicalFor(alt) : undefined;
      const isEn = path === '/en/' || path === '/en/features/';
      const alternates = altLoc
        ? [
            `    <xhtml:link rel="alternate" hreflang="${isEn ? 'de' : 'en'}" href="${escapeXml(altLoc)}"/>`,
            `    <xhtml:link rel="alternate" hreflang="${isEn ? 'en' : 'de'}" href="${escapeXml(loc)}"/>`,
            `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(isEn ? altLoc : loc)}"/>`,
          ].join('\n')
        : '';
      return [
        alternates
          ? `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n${alternates}\n  </url>\n`
          : `  <url>\n    <loc>${escapeXml(loc)}</loc>\n    <lastmod>${escapeXml(lastmod)}</lastmod>\n  </url>\n`,
      ];
    });
await writeFile(
  join(output, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
    sitemapEntries.join('') +
    '</urlset>\n',
);
await writeFile(
  join(output, 'robots.txt'),
  'User-agent: *\nAllow: /\n' + (isPreview ? '' : `Sitemap: ${site.url}/sitemap.xml\n`),
);

/* Own changelog as Atom feed – generated directly from CHANGELOG.md entries. */
const feedBase = site.url ?? 'https://opennews-app.pages.dev';
await writeFile(join(output, 'changelog.xml'), buildAtomFeedXml(feedBase, changelogEntries));

if (isPreview) {
  const headers = await readFile(join(output, '_headers'), 'utf8');
  await writeFile(join(output, '_headers'), headers.replace('/*\n', '/*\n  X-Robots-Tag: noindex, nofollow\n'));
}
