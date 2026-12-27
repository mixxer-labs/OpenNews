import { Check, ChevronRight, Plus } from 'lucide-react';
import { STARTER_PACKS } from '../../lib/feeds/catalog';
import { useI18n } from '../../lib/i18n/i18n';
import type { getMediaCopy } from '../../lib/i18n/mediaCopy';
import { formatRegionBadge } from '../../lib/i18n/regionFormat';
import type { NewsSource } from '../../types/news';
import { SourceIcon } from '../sources/SourceIcon';

type MediaCopy = ReturnType<typeof getMediaCopy>;

export function MediaStarterPackGrid({
  packs,
  onApplyStarterPack,
}: {
  packs: readonly typeof STARTER_PACKS[number][];
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
}) {
  const { t } = useI18n();
  if (!onApplyStarterPack || packs.length === 0) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {packs.map(pack => (
        <button
          key={pack.id}
          type="button"
          onClick={() => onApplyStarterPack(pack.sourceIds)}
          className="source-pack-card flex flex-col justify-between gap-2.5 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--panel)] p-4 text-left transition hover:border-[var(--accent)]/50"
        >
          <div className="space-y-1">
            <span className="block text-sm font-bold text-[var(--ink)]">{pack.label}</span>
            <span className="block text-xs leading-relaxed text-[var(--muted)]">{pack.subtitle}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)]">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {t('sourcesStarterApply')}
          </span>
        </button>
      ))}
    </div>
  );
}

export function MediaDiscoverySection({
  copy,
  packs,
  discoverChannels,
  onSources,
  onApplyStarterPack,
  onToggleSubscribe,
}: {
  copy: MediaCopy;
  packs: readonly typeof STARTER_PACKS[number][];
  discoverChannels: readonly NewsSource[];
  onSources: () => void;
  onApplyStarterPack?: (sourceIds: readonly string[]) => void;
  onToggleSubscribe?: (sourceId: string) => void;
}) {
  const { t, categoryLabel } = useI18n();
  return (
    <section aria-labelledby="media-discover-channels-heading" className="space-y-4 border-t border-[var(--line)] pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="media-discover-channels-heading" className="text-lg font-bold tracking-tight text-[var(--ink)]">
            {copy.discoverChannels}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">{copy.discoverChannelsHint}</p>
        </div>
        <button
          type="button"
          onClick={onSources}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--ink)]"
        >
          {t('discoverAllSources')}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <MediaStarterPackGrid packs={packs} onApplyStarterPack={onApplyStarterPack} />

      {onToggleSubscribe && discoverChannels.length > 0 && (
        <div className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {discoverChannels.map(src => {
            const regionBadge = formatRegionBadge(src.region);
            return (
              <div
                key={src.id}
                className="source-card flex w-[230px] shrink-0 sm:w-auto items-center justify-between gap-3 rounded-[var(--card-radius)] border p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <SourceIcon source={src} size="h-9 w-9" rounded="rounded-full" />
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[var(--ink)]">{src.name}</h3>
                    <p className="truncate text-[11px] font-medium text-[var(--muted)]">
                      {regionBadge ? `${regionBadge} · ` : ''}{categoryLabel(src.category)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleSubscribe(src.id)}
                  aria-label={src.subscribed ? `${src.name}: ${t('discoverFollowing')}` : `${src.name}: ${t('discoverFollow')}`}
                  aria-pressed={src.subscribed}
                  data-active={src.subscribed || undefined}
                  className="source-toggle-btn reaction-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                >
                  {src.subscribed ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
