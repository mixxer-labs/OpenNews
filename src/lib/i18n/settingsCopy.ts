import type { AppLanguage } from '../../types/news';
import type { Retention } from '../storage/preferences';

export interface SettingsCopy {
  motionOptions: Record<'system' | 'reduced', string>;
  hapticsLabel: string;
  hapticsHelp: string;
  retentionOptions: Record<Retention, string>;
  autoTranslateAndroid: string;
  recommendedApplied: string;
  readerNewspaperLabel: string;
  readerNewspaperHelp: string;
  ttsSystemUnsupported: string;
  ttsSystemPlaying: string;
  ttsProviderPlaying: (name: string) => string;
  ttsTestFailed: string;
  webKeysPersistLabel: string;
  webKeysPersistHelp: string;
  webKeysSessionActive: string;
  webVaultActive: string;
  webVaultPassphrasePlaceholder: string;
  webVaultSave: string;
  webVaultUnlock: string;
  webVaultClear: string;
  webVaultSaved: string;
  webVaultUnlocked: string;
  webVaultCleared: string;
  webVaultErrorPassphrase: string;
  webVaultErrorEmpty: string;
  webVaultErrorInvalid: string;
  webVaultErrorStorage: string;
}

const COPY: Record<AppLanguage, SettingsCopy> = {
  de: {
    motionOptions: { system: 'System', reduced: 'Reduziert' },
    hapticsLabel: 'Haptisches Feedback',
    hapticsHelp: 'Dezente Rückmeldung bei Umschaltern, Speichern und Tab-Wechseln.',
    retentionOptions: {
      '2': '2 Tage',
      '4': '4 Tage',
      '7': '7 Tage',
      '14': '14 Tage (Standard)',
      '30': '1 Monat (30 Tage)',
      '90': '3 Monate (90 Tage)',
    },
    autoTranslateAndroid: 'Fremdsprachige Artikel automatisch in die App-Sprache übersetzen',
    recommendedApplied: 'Empfohlene Einstellungen übernommen.',
    readerNewspaperLabel: 'Zeitungsmodus standardmäßig aktivieren',
    readerNewspaperHelp: 'Öffnet Artikel im ruhigen Zeitungs-Layout mit Serifen und Spaltenansicht auf großen Bildschirmen.',
    ttsSystemUnsupported: 'Systemstimme wird in diesem Browser nicht unterstützt.',
    ttsSystemPlaying: 'Systemstimme spielt Beispiel ab.',
    ttsProviderPlaying: name => `${name} spielt Beispiel ab.`,
    ttsTestFailed: 'Stimm-Test fehlgeschlagen.',
    webKeysPersistLabel: 'API-Schlüssel verschlüsselt im Browser speichern',
    webKeysPersistHelp: 'Standardmäßig liegen Web-Schlüssel nur im flüchtigen sessionStorage. Optional kannst du sie mit Passphrase (PBKDF2-SHA-256 + AES-GCM) verschlüsselt speichern. Hinweis: Auch Verschlüsselung und sessionStorage schützen nicht vollständig vor Schadcode (XSS) im selben Browser-Ursprung.',
    webKeysSessionActive: 'Aktuell nur für diese Browser-Sitzung gespeichert.',
    webVaultActive: 'Verschlüsselter Tresor im Browser aktiv (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Passphrase (mind. 8 Zeichen)',
    webVaultSave: 'Verschlüsselt speichern',
    webVaultUnlock: 'Entsperren',
    webVaultClear: 'Tresor löschen',
    webVaultSaved: 'Schlüssel verschlüsselt gespeichert.',
    webVaultUnlocked: 'Tresor für diese Sitzung entsperrt.',
    webVaultCleared: 'Tresor gelöscht (Sitzungsschlüssel bleiben bis zum Schließen erhalten).',
    webVaultErrorPassphrase: 'Bitte mindestens 8 Zeichen als Passphrase eingeben.',
    webVaultErrorEmpty: 'Es sind aktuell keine API-Schlüssel zum Speichern vorhanden.',
    webVaultErrorInvalid: 'Passphrase falsch oder Tresor beschädigt.',
    webVaultErrorStorage: 'Tresor konnte im Browser-Speicher nicht gesichert werden.',
  },
  en: {
    motionOptions: { system: 'System', reduced: 'Reduced' },
    hapticsLabel: 'Haptic feedback',
    hapticsHelp: 'Subtle tactile feedback on switches, saving, and tab changes.',
    retentionOptions: {
      '2': '2 days',
      '4': '4 days',
      '7': '7 days',
      '14': '14 days (Default)',
      '30': '1 month (30 days)',
      '90': '3 months (90 days)',
    },
    autoTranslateAndroid: 'Automatically translate foreign-language articles into your app language',
    recommendedApplied: 'Recommended settings applied.',
    readerNewspaperLabel: 'Enable Newspaper Mode by default',
    readerNewspaperHelp: 'Opens articles in a calm newspaper layout with serif typography and two columns on wide screens.',
    ttsSystemUnsupported: 'System voice is not supported in this browser.',
    ttsSystemPlaying: 'System voice is playing a sample.',
    ttsProviderPlaying: name => `${name} is playing a sample.`,
    ttsTestFailed: 'Voice test failed.',
    webKeysPersistLabel: 'Store API keys encrypted in the browser',
    webKeysPersistHelp: 'By default web keys live in ephemeral sessionStorage only. Optionally encrypt them with a passphrase (PBKDF2-SHA-256 + AES-GCM). Note: neither encryption nor sessionStorage can fully protect against same-origin XSS.',
    webKeysSessionActive: 'Currently kept for this browser session only.',
    webVaultActive: 'Encrypted browser vault active (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Passphrase (min. 8 characters)',
    webVaultSave: 'Save encrypted',
    webVaultUnlock: 'Unlock',
    webVaultClear: 'Delete vault',
    webVaultSaved: 'Keys saved encrypted.',
    webVaultUnlocked: 'Vault unlocked for this session.',
    webVaultCleared: 'Vault deleted (session keys stay until the tab closes).',
    webVaultErrorPassphrase: 'Enter a passphrase of at least 8 characters.',
    webVaultErrorEmpty: 'No API keys are currently set to save.',
    webVaultErrorInvalid: 'Incorrect passphrase or corrupted vault.',
    webVaultErrorStorage: 'Could not save vault to browser storage.',
  },
  fr: {
    motionOptions: { system: 'Système', reduced: 'Réduit' },
    hapticsLabel: 'Retour haptique',
    hapticsHelp: 'Retour tactile discret pour les interrupteurs, l’enregistrement et les onglets.',
    retentionOptions: {
      '2': '2 jours',
      '4': '4 jours',
      '7': '7 jours',
      '14': '14 jours (Par défaut)',
      '30': '1 mois (30 jours)',
      '90': '3 mois (90 jours)',
    },
    autoTranslateAndroid: 'Traduire automatiquement les articles en langue étrangère dans la langue de l’app',
    recommendedApplied: 'Paramètres recommandés appliqués.',
    readerNewspaperLabel: 'Activer le mode journal par défaut',
    readerNewspaperHelp: 'Ouvre les articles en mise en page journal avec police serif et colonnes sur grand écran.',
    ttsSystemUnsupported: 'La voix système n’est pas prise en charge par ce navigateur.',
    ttsSystemPlaying: 'Lecture d’un extrait avec la voix système.',
    ttsProviderPlaying: name => `Lecture d’un extrait avec ${name}.`,
    ttsTestFailed: 'Le test vocal a échoué.',
    webKeysPersistLabel: 'Stocker les clés API chiffrées dans le navigateur',
    webKeysPersistHelp: 'Par défaut, les clés web restent uniquement dans sessionStorage. En option, chiffrez-les avec une phrase secrète (PBKDF2-SHA-256 + AES-GCM). Remarque : ni le chiffrement ni sessionStorage ne protègent totalement contre le XSS de même origine.',
    webKeysSessionActive: 'Actuellement conservées uniquement pour cette session.',
    webVaultActive: 'Coffre chiffré actif dans le navigateur (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Phrase secrète (8 caractères min.)',
    webVaultSave: 'Enregistrer chiffré',
    webVaultUnlock: 'Déverrouiller',
    webVaultClear: 'Supprimer le coffre',
    webVaultSaved: 'Clés enregistrées sous forme chiffrée.',
    webVaultUnlocked: 'Coffre déverrouillé pour cette session.',
    webVaultCleared: 'Coffre supprimé (les clés de session restent actives jusqu’à la fermeture).',
    webVaultErrorPassphrase: 'Saisissez une phrase secrète d’au moins 8 caractères.',
    webVaultErrorEmpty: 'Aucune clé API n’est actuellement définie.',
    webVaultErrorInvalid: 'Phrase secrète incorrecte ou coffre endommagé.',
    webVaultErrorStorage: 'Impossible d’enregistrer le coffre dans le navigateur.',
  },
  es: {
    motionOptions: { system: 'Sistema', reduced: 'Reducido' },
    hapticsLabel: 'Respuesta háptica',
    hapticsHelp: 'Toque sutil al cambiar interruptores, guardar y cambiar de pestaña.',
    retentionOptions: {
      '2': '2 días',
      '4': '4 días',
      '7': '7 días',
      '14': '14 días (Predeterminado)',
      '30': '1 mes (30 días)',
      '90': '3 meses (90 días)',
    },
    autoTranslateAndroid: 'Traducir automáticamente artículos en otros idiomas al idioma de la app',
    recommendedApplied: 'Ajustes recomendados aplicados.',
    readerNewspaperLabel: 'Activar modo periódico por defecto',
    readerNewspaperHelp: 'Abre los artículos en diseño periódico con tipografía serif y columnas en pantallas grandes.',
    ttsSystemUnsupported: 'La voz del sistema no es compatible con este navegador.',
    ttsSystemPlaying: 'Reproduciendo muestra con la voz del sistema.',
    ttsProviderPlaying: name => `Reproduciendo muestra con ${name}.`,
    ttsTestFailed: 'Error en la prueba de voz.',
    webKeysPersistLabel: 'Guardar claves API cifradas en el navegador',
    webKeysPersistHelp: 'Por defecto las claves web solo quedan en sessionStorage. Opcionalmente puedes cifrarlas con una frase de paso (PBKDF2-SHA-256 + AES-GCM). Nota: ni el cifrado ni sessionStorage protegen por completo frente a XSS del mismo origen.',
    webKeysSessionActive: 'Actualmente guardadas solo para esta sesión.',
    webVaultActive: 'Bóveda cifrada activa en el navegador (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Frase de paso (mín. 8 caracteres)',
    webVaultSave: 'Guardar cifrado',
    webVaultUnlock: 'Desbloquear',
    webVaultClear: 'Eliminar bóveda',
    webVaultSaved: 'Claves guardadas de forma cifrada.',
    webVaultUnlocked: 'Bóveda desbloqueada para esta sesión.',
    webVaultCleared: 'Bóveda eliminada (las claves de sesión siguen hasta cerrar).',
    webVaultErrorPassphrase: 'Introduce una frase de paso de al menos 8 caracteres.',
    webVaultErrorEmpty: 'No hay claves API configuradas para guardar.',
    webVaultErrorInvalid: 'Frase de paso incorrecta o bóveda dañada.',
    webVaultErrorStorage: 'No se pudo guardar la bóveda en el navegador.',
  },
  it: {
    motionOptions: { system: 'Sistema', reduced: 'Ridotto' },
    hapticsLabel: 'Feedback aptico',
    hapticsHelp: 'Leggero ritorno tattile per interruttori, salvataggi e cambio scheda.',
    retentionOptions: {
      '2': '2 giorni',
      '4': '4 giorni',
      '7': '7 giorni',
      '14': '14 giorni (Predefinito)',
      '30': '1 mese (30 giorni)',
      '90': '3 mesi (90 giorni)',
    },
    autoTranslateAndroid: 'Traduci automaticamente gli articoli in lingua straniera nella lingua dell’app',
    recommendedApplied: 'Impostazioni consigliate applicate.',
    readerNewspaperLabel: 'Attiva modalità giornale di default',
    readerNewspaperHelp: 'Apre gli articoli in stile giornale con carattere serif e colonne sugli schermi ampi.',
    ttsSystemUnsupported: 'La voce di sistema non è supportata da questo browser.',
    ttsSystemPlaying: 'Riproduzione esempio con voce di sistema.',
    ttsProviderPlaying: name => `Riproduzione esempio con ${name}.`,
    ttsTestFailed: 'Test vocale non riuscito.',
    webKeysPersistLabel: 'Salva le chiavi API cifrate nel browser',
    webKeysPersistHelp: 'Per impostazione predefinita le chiavi web restano solo in sessionStorage. Facoltativamente puoi cifrarle con una passphrase (PBKDF2-SHA-256 + AES-GCM). Nota: né la cifratura né sessionStorage proteggono completamente da XSS della stessa origine.',
    webKeysSessionActive: 'Attualmente salvate solo per questa sessione.',
    webVaultActive: 'Cassaforte cifrata attiva nel browser (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Passphrase (min. 8 caratteri)',
    webVaultSave: 'Salva cifrato',
    webVaultUnlock: 'Sblocca',
    webVaultClear: 'Elimina cassaforte',
    webVaultSaved: 'Chiavi salvate in modo cifrato.',
    webVaultUnlocked: 'Cassaforte sbloccata per questa sessione.',
    webVaultCleared: 'Cassaforte eliminata (le chiavi di sessione restano fino alla chiusura).',
    webVaultErrorPassphrase: 'Inserisci una passphrase di almeno 8 caratteri.',
    webVaultErrorEmpty: 'Nessuna chiave API presente da salvare.',
    webVaultErrorInvalid: 'Passphrase errata o cassaforte danneggiata.',
    webVaultErrorStorage: 'Impossibile salvare la cassaforte nel browser.',
  },
  pt: {
    motionOptions: { system: 'Sistema', reduced: 'Reduzido' },
    hapticsLabel: 'Resposta tátil',
    hapticsHelp: 'Retorno sutil ao alternar botões, salvar e trocar de aba.',
    retentionOptions: {
      '2': '2 dias',
      '4': '4 dias',
      '7': '7 dias',
      '14': '14 dias (Padrão)',
      '30': '1 mês (30 dias)',
      '90': '3 meses (90 dias)',
    },
    autoTranslateAndroid: 'Traduzir automaticamente artigos noutras línguas para o idioma da app',
    recommendedApplied: 'Configurações recomendadas aplicadas.',
    readerNewspaperLabel: 'Ativar modo jornal por padrão',
    readerNewspaperHelp: 'Abre artigos em layout de jornal com tipografia serifada e colunas em telas grandes.',
    ttsSystemUnsupported: 'A voz do sistema não é suportada neste navegador.',
    ttsSystemPlaying: 'Reproduzindo amostra com a voz do sistema.',
    ttsProviderPlaying: name => `Reproduzindo amostra com ${name}.`,
    ttsTestFailed: 'O teste de voz falhou.',
    webKeysPersistLabel: 'Salvar chaves de API criptografadas no navegador',
    webKeysPersistHelp: 'Por padrão, as chaves da web ficam apenas em sessionStorage. Opcionalmente, criptografe-as com uma senha (PBKDF2-SHA-256 + AES-GCM). Aviso: nem a criptografia nem sessionStorage protegem totalmente contra XSS da mesma origem.',
    webKeysSessionActive: 'Atualmente mantidas apenas para esta sessão.',
    webVaultActive: 'Cofre criptografado ativo no navegador (PBKDF2 + AES-GCM).',
    webVaultPassphrasePlaceholder: 'Senha (mín. 8 caracteres)',
    webVaultSave: 'Salvar criptografado',
    webVaultUnlock: 'Desbloquear',
    webVaultClear: 'Excluir cofre',
    webVaultSaved: 'Chaves salvas de forma criptografada.',
    webVaultUnlocked: 'Cofre desbloqueado para esta sessão.',
    webVaultCleared: 'Cofre excluído (as chaves de sessão ficam até fechar).',
    webVaultErrorPassphrase: 'Digite uma senha com pelo menos 8 caracteres.',
    webVaultErrorEmpty: 'Nenhuma chave de API configurada para salvar.',
    webVaultErrorInvalid: 'Senha incorreta ou cofre corrompido.',
    webVaultErrorStorage: 'Não foi possível salvar o cofre no navegador.',
  },
};

export function getSettingsCopy(lang: AppLanguage): SettingsCopy {
  return COPY[lang] ?? COPY.de;
}

export interface AndroidAutoCopy {
  heading: string;
  modeLabel: string;
  modeAll: string;
  modeSubscribed: string;
  autoplayLabel: string;
  radioLabel: string;
  refreshLabel: string;
  wifiPrebufferLabel: string;
  syncNow: string;
  syncDone: (episodes: number, stations: number) => string;
  hint: string;
}

const AUTO_COPY: Record<AppLanguage, AndroidAutoCopy> = {
  de: {
    heading: 'Android Auto',
    modeLabel: 'Audio-Quellen im Auto',
    modeAll: 'Alle Audio-Quellen & Updates',
    modeSubscribed: 'Nur abonnierte Podcasts',
    autoplayLabel: 'Nächste Folge automatisch abspielen',
    radioLabel: 'Live-Radio im Auto anzeigen',
    refreshLabel: 'Podcasts im Auto direkt per HTTPS laden',
    wifiPrebufferLabel: 'Top-Updates im WLAN für Android Auto vorladen',
    syncNow: 'Jetzt für Android Auto aktualisieren',
    syncDone: (ep, st) => `${ep} Episoden & ${st} Radiosender bereit.`,
    hint: 'Spielt im Auto Tagesschau 20 Uhr (auch vom Vortag), DLF, Podcasts und Live-Radio ab – direkt aus der Android-Auto-Oberfläche.',
  },
  en: {
    heading: 'Android Auto',
    modeLabel: 'Audio sources in car',
    modeAll: 'All audio sources & updates',
    modeSubscribed: 'Subscribed podcasts only',
    autoplayLabel: 'Autoplay next episode in queue',
    radioLabel: 'Show Live Radio in Android Auto',
    refreshLabel: 'Fetch podcast feeds directly in car',
    wifiPrebufferLabel: 'Preload top news updates over Wi-Fi',
    syncNow: 'Refresh Android Auto now',
    syncDone: (ep, st) => `${ep} episodes & ${st} radio stations ready.`,
    hint: 'Play news updates, podcasts, and live radio straight from your car display.',
  },
  fr: {
    heading: 'Android Auto',
    modeLabel: 'Sources audio en voiture',
    modeAll: 'Toutes les sources audio',
    modeSubscribed: 'Podcasts abonnés uniquement',
    autoplayLabel: 'Lecture automatique de la suite',
    radioLabel: 'Afficher la radio en direct',
    refreshLabel: 'Actualiser les flux en direct',
    wifiPrebufferLabel: 'Précharger les flashs en Wi-Fi',
    syncNow: 'Actualiser pour Android Auto',
    syncDone: (ep, st) => `${ep} épisodes & ${st} radios prêts.`,
    hint: 'Écoutez flashs info, podcasts et radios d’information directement sur l’écran de la voiture.',
  },
  es: {
    heading: 'Android Auto',
    modeLabel: 'Fuentes de audio en el coche',
    modeAll: 'Todas las fuentes de audio',
    modeSubscribed: 'Solo podcasts suscritos',
    autoplayLabel: 'Reproducir siguiente episodio',
    radioLabel: 'Mostrar radio en directo',
    refreshLabel: 'Actualizar feeds directamente en el coche',
    wifiPrebufferLabel: 'Precargar boletines por Wi-Fi',
    syncNow: 'Actualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episodios y ${st} emisoras listos.`,
    hint: 'Escucha boletines, podcasts y radios de noticias directamente desde la pantalla del coche.',
  },
  it: {
    heading: 'Android Auto',
    modeLabel: 'Fonti audio in auto',
    modeAll: 'Tutte le fonti audio',
    modeSubscribed: 'Solo podcast seguiti',
    autoplayLabel: 'Riproduci episodio successivo',
    radioLabel: 'Mostra radio in diretta',
    refreshLabel: 'Aggiorna i feed direttamente in auto',
    wifiPrebufferLabel: 'Precarica i notiziari in Wi-Fi',
    syncNow: 'Aggiorna per Android Auto',
    syncDone: (ep, st) => `${ep} episodi e ${st} radio pronti.`,
    hint: 'Ascolta notiziari, podcast e radio live direttamente dallo schermo dell’auto.',
  },
  pt: {
    heading: 'Android Auto',
    modeLabel: 'Fontes de áudio no carro',
    modeAll: 'Todas as fontes de áudio',
    modeSubscribed: 'Apenas podcasts subscritos',
    autoplayLabel: 'Reproduzir episódio seguinte',
    radioLabel: 'Mostrar rádio ao vivo',
    refreshLabel: 'Atualizar feeds diretamente no carro',
    wifiPrebufferLabel: 'Pré-carregar boletins por Wi-Fi',
    syncNow: 'Atualizar para Android Auto',
    syncDone: (ep, st) => `${ep} episódios e ${st} rádios prontos.`,
    hint: 'Ouça boletins, podcasts e rádios de notícias diretamente no ecrã do carro.',
  },
};

export function getAndroidAutoCopy(lang: AppLanguage): AndroidAutoCopy {
  return AUTO_COPY[lang] ?? AUTO_COPY.de;
}
