import { useMemo } from 'react';
import type { AIProviderConfig, NewsArticle, PersonalizationProfile } from '../../types/news';
import { useI18n } from '../../lib/i18n/i18n';
import { buildLocalWeeklyReview } from '../../lib/search/weeklyReview';

export function WeeklyReview({
  articles,
  profile,
  onOpenArticle,
}: {
  articles: NewsArticle[];
  config?: AIProviderConfig;
  profile: Pick<PersonalizationProfile, 'bookmarkedIds' | 'likedIds' | 'readIds'>;
  week?: string;
  hasCloudAI?: boolean;
  onOpenArticle: (article: NewsArticle, contextList?: readonly NewsArticle[]) => void;
}) {
  const { t, categoryLabel } = useI18n();

  const localSummary = useMemo(
    () => buildLocalWeeklyReview(articles, profile, Date.now()),
    [articles, profile],
  );

  if (localSummary.totalCount === 0) return null;

  return (
    <section className="settings-group space-y-3 p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-bold text-[var(--ink)]">{t('weeklyReviewTitle')}</h2>
        <p className="text-xs text-[var(--muted)]">{t('weeklyReviewLocalDesc')}</p>
      </div>

      <p className="text-xs font-medium text-[var(--ink)] tabular-nums">
        {t('weeklyReviewLocalSummary', {
          count: localSummary.totalCount,
          read: localSummary.readCount,
          saved: localSummary.savedCount,
          liked: localSummary.likedCount,
        })}
      </p>

      {(localSummary.topTopics.length > 0 || localSummary.topSources.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {localSummary.topTopics.map(item => (
            <span
              key={item.topic}
              className="rounded-full bg-[var(--control)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] tabular-nums"
            >
              {categoryLabel(item.topic)} · {item.count}
            </span>
          ))}
          {localSummary.topSources.map(item => (
            <span
              key={item.sourceId}
              className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] font-medium text-[var(--muted)] tabular-nums"
            >
              {item.sourceName} · {item.count}
            </span>
          ))}
        </div>
      )}

      {localSummary.highlights.length > 0 && (
        <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)] pt-1">
          {localSummary.highlights.map(item => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onOpenArticle(item, localSummary.highlights)}
                className="flex w-full items-baseline justify-between gap-3 py-2 text-left text-xs transition-colors hover:text-[var(--accent)]"
              >
                <span className="min-w-0 flex-1 truncate font-semibold text-[var(--ink)]">
                  {item.title}
                </span>
                <span className="shrink-0 text-[11px] text-[var(--muted)]">
                  {item.sourceName}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
