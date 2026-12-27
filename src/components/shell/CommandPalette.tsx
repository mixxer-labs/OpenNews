import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Home, Search, Settings, ShieldCheck, Sparkles, User, X } from 'lucide-react';
import { useI18n } from '../../lib/i18n/i18n';
import type { AppLanguage } from '../../types/news';

export interface CommandPaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon: typeof Search;
  run: () => void;
}

const PALETTE_COPY: Record<AppLanguage, {
  title: string;
  placeholder: string;
  empty: string;
  home: string;
  search: string;
  settings: string;
  aiSettings: string;
  privacy: string;
  profile: string;
}> = {
  de: {
    title: 'Befehlspalette',
    placeholder: 'Aktion oder Bereich suchen…',
    empty: 'Keine passende Aktion gefunden.',
    home: 'Zur Startseite (Heute)',
    search: 'Suche öffnen',
    settings: 'Einstellungen öffnen',
    aiSettings: 'KI-Einstellungen & Modelle',
    privacy: 'Transparenz-Center (Datenschutz)',
    profile: 'Profil & Gespeichert',
  },
  en: {
    title: 'Command palette',
    placeholder: 'Search action or section…',
    empty: 'No matching action found.',
    home: 'Go to Today',
    search: 'Open search',
    settings: 'Open settings',
    aiSettings: 'AI settings & models',
    privacy: 'Transparency Center (Privacy)',
    profile: 'Profile & Saved',
  },
  fr: {
    title: 'Palette de commandes',
    placeholder: 'Rechercher une action…',
    empty: 'Aucune action correspondante.',
    home: 'Aller à Aujourd’hui',
    search: 'Ouvrir la recherche',
    settings: 'Ouvrir les paramètres',
    aiSettings: 'Paramètres IA et modèles',
    privacy: 'Centre de transparence',
    profile: 'Profil et favoris',
  },
  es: {
    title: 'Paleta de comandos',
    placeholder: 'Buscar acción o sección…',
    empty: 'No se encontró ninguna acción.',
    home: 'Ir a Hoy',
    search: 'Abrir búsqueda',
    settings: 'Abrir ajustes',
    aiSettings: 'Ajustes de IA y modelos',
    privacy: 'Centro de transparencia',
    profile: 'Perfil y guardados',
  },
  it: {
    title: 'Tavolozza comandi',
    placeholder: 'Cerca azione o sezione…',
    empty: 'Nessuna azione trovata.',
    home: 'Vai a Oggi',
    search: 'Apri ricerca',
    settings: 'Apri impostazioni',
    aiSettings: 'Impostazioni IA e modelli',
    privacy: 'Centro trasparenza',
    profile: 'Profilo e salvati',
  },
  pt: {
    title: 'Paleta de comandos',
    placeholder: 'Procurar ação ou secção…',
    empty: 'Nenhuma ação encontrada.',
    home: 'Ir para Hoje',
    search: 'Abrir pesquisa',
    settings: 'Abrir definições',
    aiSettings: 'Definições IA e modelos',
    privacy: 'Centro de transparência',
    profile: 'Perfil e guardados',
  },
};

export function CommandPalette({
  open,
  onClose,
  onNavigateHome,
  onOpenSearch,
  onOpenSettings,
  onOpenAI,
  onOpenPrivacy,
  onOpenProfile,
}: {
  open: boolean;
  onClose: () => void;
  onNavigateHome: () => void;
  onOpenSearch: () => void;
  onOpenSettings: () => void;
  onOpenAI: () => void;
  onOpenPrivacy: () => void;
  onOpenProfile: () => void;
}) {
  const { lang, t } = useI18n();
  const copy = PALETTE_COPY[lang] ?? PALETTE_COPY.de;
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const actions = useMemo<CommandPaletteAction[]>(() => [
    { id: 'home', label: copy.home, icon: Home, run: onNavigateHome },
    { id: 'search', label: copy.search, hint: '/', icon: Compass, run: onOpenSearch },
    { id: 'settings', label: copy.settings, icon: Settings, run: onOpenSettings },
    { id: 'ai', label: copy.aiSettings, icon: Sparkles, run: onOpenAI },
    { id: 'privacy', label: copy.privacy, icon: ShieldCheck, run: onOpenPrivacy },
    { id: 'profile', label: copy.profile, icon: User, run: onOpenProfile },
  ], [copy, onNavigateHome, onOpenSearch, onOpenSettings, onOpenAI, onOpenPrivacy, onOpenProfile]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(a => a.label.toLowerCase().includes(q));
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      data-testid="command-palette"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[14vh] backdrop-blur-[2px]"
    >
      <div
        onClick={event => event.stopPropagation()}
        className="settings-group w-full max-w-md space-y-3 p-4 shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--line)] pb-2.5">
          <Search size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            aria-label={copy.placeholder}
            data-testid="command-palette-input"
            className="w-full bg-transparent text-sm text-[var(--ink)] outline-none placeholder:text-[var(--muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--control)]"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        {filtered.length === 0 ? (
          <p className="py-3 text-center text-xs text-[var(--muted)]">{copy.empty}</p>
        ) : (
          <ul className="space-y-1">
            {filtered.map(action => {
              const Icon = action.icon;
              return (
                <li key={action.id}>
                  <button
                    type="button"
                    data-command-id={action.id}
                    onClick={() => {
                      onClose();
                      action.run();
                    }}
                    className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-sm font-medium text-[var(--ink)] transition hover:bg-[var(--control)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon size={15} className="text-[var(--muted)]" aria-hidden="true" />
                      <span>{action.label}</span>
                    </span>
                    {action.hint && (
                      <kbd className="rounded bg-[var(--control)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                        {action.hint}
                      </kbd>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
