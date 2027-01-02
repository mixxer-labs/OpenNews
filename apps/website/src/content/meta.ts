import { productData } from './productData.ts';
import { site } from './site.ts';

const { sourcesCount, languageCount, radioCount } = productData;

/* Every indexable route carries its own title (50–60 chars) and description
   (150–160 chars) – enforced by meta.test.ts. Adding a route here is enough:
   the prerender build, the canonical links and the sitemap follow. */
export const routes = {
  '/': {
    title: 'OpenNews – Open-Source News-App & RSS-Reader ohne Tracking',
    description: `${sourcesCount} Feeds in ${languageCount} Sprachen, ${radioCount} Live-Radiosender & Reader: Open-Source-Nachrichten-App & RSS-Reader ohne Tracking, Werbung, Algorithmus oder Konto als PWA.`,
  },
  '/features/': {
    title: 'OpenNews Funktionen – Quellen, Bündelung, Radio & Widget',
    description: `${sourcesCount} Feeds in ${languageCount} Sprachen, Perspektivenvergleich, ${radioCount} Live-Radiosender, Videos & Podcasts, OPML-Import/Export, Offline-Paket, Android Auto & Widget im Überblick.`,
  },
  '/privatsphaere/': {
    title: 'Privatsphäre bei OpenNews – kein Tracking, offener Code',
    description: 'OpenNews läuft ohne Konto, Werbung & Tracking. Quellen, Verlauf und Einstellungen bleiben lokal; wie Feeds im Web und auf Android laden, zeigen wir offen.',
  },
  '/faq/': {
    title: 'OpenNews FAQ – Antworten zu Kosten, Konto & iPhone',
    description: 'Was kostet OpenNews? Brauchst du ein Konto? Wie läuft es auf iOS und im Play-Store-Test? Antworten zu Datenschutz, Quellen und Funktionen im Überblick.',
  },
  '/changelog/': {
    title: 'OpenNews Changelog – alle Neuerungen & Versionen im Blick',
    description: 'Alle wesentlichen Änderungen an OpenNews direkt aus den Release-Notizen: neue Funktionen, Korrekturen & Verbesserungen jeder Version – auch als Atom-Feed.',
  },
  '/en/': {
    title: 'OpenNews – Open-Source News App & RSS Reader, No Ads',
    description: `OpenNews bundles ${sourcesCount} feeds in ${languageCount} languages, ${radioCount} live radio stations, videos, podcasts and a calm reader for Web & Android – open source, ad-free, no tracking.`,
  },
  '/en/features/': {
    title: 'OpenNews Features – Sources, Bundling, Radio & Widget',
    description: `Explore ${sourcesCount} curated feeds in ${languageCount} languages, perspective bundling, ${radioCount} live radio stations, videos, podcasts, OPML import, offline reading pack & widgets.`,
  },
  '/datenschutz/': {
    title: 'Datenschutz bei OpenNews – lokal lesen, ohne Tracking',
    description: 'Wie OpenNews mit deinen Daten umgeht: alles lokal auf deinem Gerät, 0 Tracker, kein Konto. Feed-Abrufe, Hosting und deine Rechte auf einen Blick erklärt.',
  },
  '/impressum/': {
    title: 'Impressum von OpenNews – Betreiber & Kontaktangaben',
    description: 'Anbieterkennzeichnung der OpenNews-Website und -App: Betreiber der Website, ladungsfähige Anschrift und Kontaktmöglichkeiten auf einen Blick hier erklärt.',
  },
  '/kontakt/': {
    title: 'Kontakt zu OpenNews – Feedback, Fehler & Datenschutz',
    description: 'Du hast Feedback, einen Fehler gefunden oder eine Datenschutzfrage? Schreib uns gern – mit App-Version und kurzer Beschreibung geht es am schnellsten.',
  },
  '/404': {
    title: 'Seite nicht gefunden – OpenNews',
    description: 'Zurück zur OpenNews-Startseite.',
  },
} as const;

export type Route = keyof typeof routes;

export function canonicalFor(path: Route): string | undefined {
  if (site.url && path !== '/404') return site.url + path;
}

/** DE <-> EN counterpart for hreflang alternates (undefined when none exists). */
export const alternateRoutes: Partial<Record<Route, Route>> = {
  '/': '/en/',
  '/en/': '/',
  '/features/': '/en/features/',
  '/en/features/': '/features/',
};
