import { renderToStaticMarkup } from 'react-dom/server';
import { Page } from './Page.tsx';
import { alternateRoutes, canonicalFor, routes, type Route } from './content/meta.ts';
import { faqEntriesDe, faqEntriesEn, landingFaqEntriesDe } from './content/faq.ts';
import { productData } from './content/productData.ts';
import { isPreview, site } from './content/site.ts';

/* Structured data: Organization + WebSite + SoftwareApplication/WebApplication + FAQPage as static HTML JSON-LD.
   All numbers derive from productData (single source of truth).
   No aggregateRating – that only appears once genuine Play ratings exist. */
const SCREENSHOT_FILES = [
  'desktop-heute-light.webp',
  'desktop-heute.webp',
  'heute.webp',
  'artikel.webp',
  'entdecken.webp',
  'medien.webp',
  'widget.webp',
] as const;

const MIT_LICENSE_URL = 'https://opensource.org/license/mit';

const DEFAULT_GOOGLE_SITE_VERIFICATION = 'QgZHgxHP8tPulBF9XU16_nGnNHHR5VRk_p2ofiPTLeg';
const DEFAULT_BING_SITE_VERIFICATION = 'D6DB1F8E88BCF5F6E355309389AE407B';

function organizationData(baseUrl: string) {
  return {
    '@type': 'Organization',
    '@id': `${baseUrl}/#organization`,
    name: site.name,
    url: `${baseUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${baseUrl}/icon-512.png`,
      width: 512,
      height: 512,
    },
    sameAs: [site.sourceUrl, `${baseUrl}/changelog.xml`],
  };
}

function faqPageData(canonical: string, entries: typeof faqEntriesDe, english: boolean) {
  return {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    inLanguage: english ? 'en' : 'de-DE',
    mainEntity: entries.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

function applicationData(canonical: string, baseUrl: string, english: boolean) {
  const {
    version,
    latestReleaseDate,
    sourcesCount,
    languageCount,
    starterPacksCount,
    radioCount,
    offlinePackMax,
    license,
  } = productData;

  const featureList = english
    ? [
        `${sourcesCount} curated feeds & ${starterPacksCount} starter packs across ${languageCount} languages, plus OPML import/export`,
        'Zero-API multi-source perspective bundling and local ranking on device',
        `${radioCount} curated live radio stations including Android Auto`,
        'News videos, podcasts and inline 2-minute daily briefing',
        'Publisher-safe reader mode that respects paywalls and links to original sources',
        offlinePackMax
          ? `Offline reading pack (up to ${offlinePackMax} articles) and Android home-screen widget`
          : 'Offline reading pack and Android home-screen widget',
        `Free and open source (${license}) without an account or user tracking`,
      ]
    : [
        `${sourcesCount} kuratierte Feeds & ${starterPacksCount} Starterpakete in ${languageCount} Sprachen, inklusive OPML-Import/-Export`,
        'Zero-API-Perspektivenvergleich und lokale Sortierung direkt auf dem Gerät',
        `${radioCount} kuratierte Live-Radiosender inklusive Android Auto`,
        'Nachrichten-Videos, Podcasts und integriertes 2-Minuten-Tagesbriefing',
        'Lesemodus mit Verlagsschutz und konsequentem Paywall-Respekt',
        offlinePackMax
          ? `Offline-Paket (bis zu ${offlinePackMax} Artikel) und Android-Homescreen-Widget`
          : 'Offline-Paket und Android-Homescreen-Widget',
        `Kostenlos und Open Source (${license}) ohne Benutzerkonto und ohne Tracking`,
      ];

  return {
    '@type': ['SoftwareApplication', 'WebApplication'],
    '@id': `${canonical}#app`,
    name: 'OpenNews',
    alternateName: english ? 'OpenNews Web App & Android App' : 'OpenNews Web-App & Android-App',
    applicationCategory: 'NewsApplication',
    operatingSystem: 'Web, Android, iOS (PWA)',
    url: `${baseUrl}/app/`,
    downloadUrl: site.playStoreUrl ?? 'https://play.google.com/apps/testing/io.opennews.app',
    codeRepository: site.sourceUrl,
    license: MIT_LICENSE_URL,
    softwareVersion: version,
    dateModified: latestReleaseDate,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
    publisher: { '@id': `${baseUrl}/#organization` },
    screenshot: SCREENSHOT_FILES.map((file) => `${baseUrl}/screenshots/${file}`),
    sameAs: [
      site.sourceUrl,
      site.playStoreUrl ?? 'https://play.google.com/apps/testing/io.opennews.app',
    ],
    featureList,
    description: english
      ? `OpenNews bundles ${sourcesCount} self-chosen feeds across ${languageCount} languages, brings together articles, news videos, podcasts and ${radioCount} live radio stations, and works with no account or tracking.`
      : `OpenNews bündelt ${sourcesCount} selbst gewählte Nachrichtenquellen in ${languageCount} Sprachen, vereint Artikel, Nachrichten-Videos, Podcasts und ${radioCount} Live-Radiosender und arbeitet ohne Tracking oder Konto.`,
  };
}

export function renderDocument(template: string, path: Route) {
  const { title, description } = routes[path];
  const canonical = canonicalFor(path);
  const baseUrl = site.url;
  const socialImage = baseUrl ? `${baseUrl}/og/opennews.jpg` : undefined;
  const socialAlt = path === '/en/' || path === '/en/features/'
    ? 'OpenNews app preview with Today view and sample headlines'
    : 'OpenNews mit der App-Ansicht Heute und Beispieldaten';
  const isLanding = path === '/' || path === '/en/';
  const isEnglish = path === '/en/' || path === '/en/features/';
  const googleVerification = (process.env.VITE_GOOGLE_SITE_VERIFICATION ?? '').trim() || DEFAULT_GOOGLE_SITE_VERIFICATION;
  const bingVerification = (process.env.VITE_BING_SITE_VERIFICATION ?? '').trim() || DEFAULT_BING_SITE_VERIFICATION;
  const graph: Array<Record<string, unknown>> = [];

  if (canonical && baseUrl && !isPreview && path === '/') {
    graph.push(
      organizationData(baseUrl),
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'de-DE',
        publisher: { '@id': `${baseUrl}/#organization` },
        sameAs: [site.sourceUrl, `${baseUrl}/changelog.xml`],
        description: 'Offizielle Produktwebsite der Open-Source-Nachrichten-App OpenNews für Web und Android.',
      },
      applicationData(canonical, baseUrl, false),
      faqPageData(canonical, landingFaqEntriesDe, false),
    );
  }
  if (canonical && baseUrl && !isPreview && path === '/en/') {
    graph.push(
      organizationData(baseUrl),
      {
        '@type': 'WebSite',
        '@id': `${canonical}#website`,
        url: canonical,
        name: site.name,
        inLanguage: 'en',
        publisher: { '@id': `${baseUrl}/#organization` },
        sameAs: [site.sourceUrl, `${baseUrl}/changelog.xml`],
        description: 'Official product website of the open-source news app OpenNews for Web and Android.',
      },
      applicationData(canonical, baseUrl, true),
      faqPageData(canonical, faqEntriesEn, true),
    );
  }
  if (canonical && !isPreview && path === '/faq/') {
    graph.push(faqPageData(canonical, faqEntriesDe, false));
  }

  const data = graph.length > 0 ? { '@context': 'https://schema.org', '@graph': graph } : undefined;
  const alternate = alternateRoutes[path];
  const alternateCanonical = alternate ? canonicalFor(alternate) : undefined;
  const head = renderToStaticMarkup(<>
    <title>{title}</title>
    <meta name="description" content={description} />
    {isLanding && <meta name="author" content="OpenNews (mixxer-labs)" />}
    {googleVerification && <meta name="google-site-verification" content={googleVerification} />}
    {bingVerification && <meta name="msvalidate.01" content={bingVerification} />}
    <meta name="theme-color" content="#0f1013" media="(prefers-color-scheme: dark)" />
    <meta name="theme-color" content="#f5f3ee" media="(prefers-color-scheme: light)" />
    <link rel="alternate" type="application/atom+xml" title="OpenNews Changelog" href="/changelog.xml" />
    {(isPreview || path === '/404') && <meta name="robots" content="noindex, nofollow" />}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content={isEnglish ? 'en_US' : 'de_DE'} />
    <meta property="og:site_name" content={site.name} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    {canonical && <><link rel="canonical" href={canonical} /><meta property="og:url" content={canonical} /></>}
    {canonical && alternateCanonical && <>
      <link rel="alternate" hrefLang={isEnglish ? 'de' : 'en'} href={alternateCanonical} />
      <link rel="alternate" hrefLang={isEnglish ? 'en' : 'de'} href={canonical} />
      <link rel="alternate" hrefLang="x-default" href={isEnglish ? alternateCanonical : canonical} />
    </>}
    {socialImage && <>
      <meta property="og:image" content={socialImage} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={socialAlt} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={socialImage} />
      <meta name="twitter:image:alt" content={socialAlt} />
    </>}
    {data && <script type="application/ld+json" dangerouslySetInnerHTML={{
      __html: JSON.stringify(data).replace(/</g, '\\u003c'),
    }} />}
  </>);

  const bodyClass = isLanding ? 'page-landing' : 'page-legal';
  const localizedTemplate = isEnglish ? template.replace('<html lang="de"', '<html lang="en"') : template;
  // React SSR emits camelCase DOM prop names; normalize to lowercase HTML attributes.
  const staticHead = head.replaceAll('hrefLang=', 'hreflang=');
  const staticBody = renderToStaticMarkup(<Page path={path} />)
    .replaceAll('hrefLang=', 'hreflang=')
    .replaceAll('fetchPriority=', 'fetchpriority=');
  return localizedTemplate.replace('<!--site-head-->', () => staticHead)
    .replace('<body>', () => `<body class="${bodyClass}">`)
    .replace('<!--site-body-->', () => staticBody);
}