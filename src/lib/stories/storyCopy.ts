import type { AppLanguage } from '../../types/news';

export interface StoryDetailCopy {
  title: string;
  publishersCount: (count: number) => string;
  reportsCount: (count: number) => string;
  freeFirstBadge: string;
  paywallBadge: string;
  freeBadge: string;
  sameTextBadge: string;
  tabHeadlines: string;
  tabTimeline: string;
  openInReader: string;
  openOriginal: string;
  copyLink: string;
  linkCopied: string;
  close: string;
  openStoryPage: string;
  followStory: string;
  followingStory: string;
  followAlertLabel: string;
  sourceUnchecked: string;
  sourceEvidence: string;
  blindspotHeading: string;
  ownershipLabel: Record<'public' | 'private' | 'party-affiliated' | 'state' | 'nonprofit' | 'cooperative', string>;
  blindspotOwnershipOnly: (label: string) => string;
  blindspotCountryOnly: (code: string) => string;
}

const STORY_COPY: Record<AppLanguage, StoryDetailCopy> = {
  de: {
    title: 'Story im Überblick',
    publishersCount: (count) => (count === 1 ? '1 Verlag' : `${count} Verlage`),
    reportsCount: (count) => (count === 1 ? '1 Bericht' : `${count} Berichte`),
    freeFirstBadge: 'Frei lesbar zuerst',
    paywallBadge: 'Abo',
    freeBadge: 'Frei',
    sameTextBadge: 'gleicher Text',
    tabHeadlines: 'Schlagzeilen',
    tabTimeline: 'Verlauf',
    openInReader: 'Im Reader lesen',
    openOriginal: 'Original',
    copyLink: 'Link kopieren',
    linkCopied: 'Kopiert',
    close: 'Schließen',
    openStoryPage: 'Alle Quellen vergleichen',
    followStory: 'Story folgen',
    followingStory: 'Folge ich',
    followAlertLabel: 'Hinweis bei neuen Berichten',
    sourceUnchecked: 'nicht geprüft',
    sourceEvidence: 'Beleg',
    blindspotHeading: 'Zusammensetzung',
    ownershipLabel: {
      public: 'öffentlich-rechtlich',
      private: 'privat',
      'party-affiliated': 'parteinah',
      state: 'staatlich',
      nonprofit: 'gemeinnützig',
      cooperative: 'Genossenschaft',
    },
    blindspotOwnershipOnly: (label) => `Aktuell berichten nur Quellen vom Typ „${label}“.`,
    blindspotCountryOnly: (code) => `Aktuell nur Quellen aus ${code}.`,
  },
  en: {
    title: 'Story overview',
    publishersCount: (count) => (count === 1 ? '1 publisher' : `${count} publishers`),
    reportsCount: (count) => (count === 1 ? '1 report' : `${count} reports`),
    freeFirstBadge: 'Free to read first',
    paywallBadge: 'Paywall',
    freeBadge: 'Free',
    sameTextBadge: 'same text',
    tabHeadlines: 'Headlines',
    tabTimeline: 'Timeline',
    openInReader: 'Read in Reader',
    openOriginal: 'Original',
    copyLink: 'Copy link',
    linkCopied: 'Copied',
    close: 'Close',
    openStoryPage: 'Compare all sources',
    followStory: 'Follow story',
    followingStory: 'Following',
    followAlertLabel: 'Notify on new reports',
    sourceUnchecked: 'not verified',
    sourceEvidence: 'Evidence',
    blindspotHeading: 'Coverage makeup',
    ownershipLabel: {
      public: 'public-service',
      private: 'private',
      'party-affiliated': 'party-affiliated',
      state: 'state-owned',
      nonprofit: 'nonprofit',
      cooperative: 'cooperative',
    },
    blindspotOwnershipOnly: (label) => `Currently only ${label} outlets report this story.`,
    blindspotCountryOnly: (code) => `Currently only sources from ${code}.`,
  },
  fr: {
    title: 'Vue d’ensemble',
    publishersCount: (count) => (count === 1 ? '1 éditeur' : `${count} éditeurs`),
    reportsCount: (count) => (count === 1 ? '1 article' : `${count} articles`),
    freeFirstBadge: 'Accès libre d’abord',
    paywallBadge: 'Abonnement',
    freeBadge: 'Libre',
    sameTextBadge: 'même texte',
    tabHeadlines: 'Titres',
    tabTimeline: 'Chronologie',
    openInReader: 'Lire dans le lecteur',
    openOriginal: 'Original',
    copyLink: 'Copier le lien',
    linkCopied: 'Copié',
    close: 'Fermer',
    openStoryPage: 'Comparer toutes les sources',
    followStory: 'Suivre',
    followingStory: 'Suivi',
    followAlertLabel: 'Alerte nouveaux articles',
    sourceUnchecked: 'non vérifié',
    sourceEvidence: 'Source',
    blindspotHeading: 'Composition',
    ownershipLabel: {
      public: 'service public',
      private: 'privé',
      'party-affiliated': 'affilié à un parti',
      state: 'étatique',
      nonprofit: 'sans but lucratif',
      cooperative: 'coopérative',
    },
    blindspotOwnershipOnly: (label) => `Actuellement uniquement des médias de type « ${label} ».`,
    blindspotCountryOnly: (code) => `Actuellement uniquement des sources de ${code}.`,
  },
  es: {
    title: 'Resumen de la historia',
    publishersCount: (count) => (count === 1 ? '1 medio' : `${count} medios`),
    reportsCount: (count) => (count === 1 ? '1 artículo' : `${count} artículos`),
    freeFirstBadge: 'Gratis primero',
    paywallBadge: 'Suscripción',
    freeBadge: 'Gratis',
    sameTextBadge: 'mismo texto',
    tabHeadlines: 'Titulares',
    tabTimeline: 'Cronología',
    openInReader: 'Leer en el lector',
    openOriginal: 'Original',
    copyLink: 'Copiar enlace',
    linkCopied: 'Copiado',
    close: 'Cerrar',
    openStoryPage: 'Comparar todas las fuentes',
    followStory: 'Seguir historia',
    followingStory: 'Siguiendo',
    followAlertLabel: 'Avisar de nuevos artículos',
    sourceUnchecked: 'no verificado',
    sourceEvidence: 'Fuente',
    blindspotHeading: 'Composición',
    ownershipLabel: {
      public: 'público',
      private: 'privado',
      'party-affiliated': 'afiliado a partido',
      state: 'estatal',
      nonprofit: 'sin ánimo de lucro',
      cooperative: 'cooperativa',
    },
    blindspotOwnershipOnly: (label) => `Actualmente solo informan medios de tipo «${label}».`,
    blindspotCountryOnly: (code) => `Actualmente solo fuentes de ${code}.`,
  },
  it: {
    title: 'Panoramica storia',
    publishersCount: (count) => (count === 1 ? '1 editore' : `${count} editori`),
    reportsCount: (count) => (count === 1 ? '1 articolo' : `${count} articoli`),
    freeFirstBadge: 'Gratuiti prima',
    paywallBadge: 'Abbonamento',
    freeBadge: 'Gratuito',
    sameTextBadge: 'stesso testo',
    tabHeadlines: 'Titoli',
    tabTimeline: 'Cronologia',
    openInReader: 'Leggi nel lettore',
    openOriginal: 'Originale',
    copyLink: 'Copia link',
    linkCopied: 'Copiato',
    close: 'Chiudi',
    openStoryPage: 'Confronta tutte le fonti',
    followStory: 'Segui storia',
    followingStory: 'Seguita',
    followAlertLabel: 'Avviso nuovi articoli',
    sourceUnchecked: 'non verificato',
    sourceEvidence: 'Fonte',
    blindspotHeading: 'Composizione',
    ownershipLabel: {
      public: 'servizio pubblico',
      private: 'privato',
      'party-affiliated': 'legato a partito',
      state: 'statale',
      nonprofit: 'no-profit',
      cooperative: 'cooperativa',
    },
    blindspotOwnershipOnly: (label) => `Al momento solo testate di tipo «${label}».`,
    blindspotCountryOnly: (code) => `Al momento solo fonti da ${code}.`,
  },
  pt: {
    title: 'Visão geral da história',
    publishersCount: (count) => (count === 1 ? '1 editor' : `${count} editores`),
    reportsCount: (count) => (count === 1 ? '1 reportagem' : `${count} reportagens`),
    freeFirstBadge: 'Grátis primeiro',
    paywallBadge: 'Assinatura',
    freeBadge: 'Grátis',
    sameTextBadge: 'mesmo texto',
    tabHeadlines: 'Manchetes',
    tabTimeline: 'Linha do tempo',
    openInReader: 'Ler no leitor',
    openOriginal: 'Original',
    copyLink: 'Copiar link',
    linkCopied: 'Copiado',
    close: 'Fechar',
    openStoryPage: 'Comparar todas as fontes',
    followStory: 'Seguir história',
    followingStory: 'Seguindo',
    followAlertLabel: 'Aviso de novas reportagens',
    sourceUnchecked: 'não verificado',
    sourceEvidence: 'Fonte',
    blindspotHeading: 'Composição',
    ownershipLabel: {
      public: 'serviço público',
      private: 'privado',
      'party-affiliated': 'ligado a partido',
      state: 'estatal',
      nonprofit: 'sem fins lucrativos',
      cooperative: 'cooperativa',
    },
    blindspotOwnershipOnly: (label) => `No momento, apenas veículos do tipo «${label}».`,
    blindspotCountryOnly: (code) => `No momento, apenas fontes de ${code}.`,
  },
};

export function getStoryCopy(lang: AppLanguage): StoryDetailCopy {
  return STORY_COPY[lang] ?? STORY_COPY.de;
}
