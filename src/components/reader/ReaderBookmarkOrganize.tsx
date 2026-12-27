import { Folder, Tag, X } from 'lucide-react';
import { useState, type RefObject } from 'react';
import { useI18n } from '../../lib/i18n/i18n';
import type { BookmarkCollectionsState } from '../../lib/storage/bookmarkCollections';

export function ReaderBookmarkOrganize({
  articleId,
  bookmarkCollections,
  open,
  buttonRef,
  onToggleOpen,
  onSetBookmarkFolder,
  onAddBookmarkTag,
  onRemoveBookmarkTag,
}: {
  articleId: string;
  bookmarkCollections: BookmarkCollectionsState;
  open: boolean;
  buttonRef: RefObject<HTMLButtonElement | null>;
  onToggleOpen: () => void;
  onSetBookmarkFolder?: (articleId: string, folderId: string | undefined) => void;
  onAddBookmarkTag?: (articleId: string, tag: string) => void;
  onRemoveBookmarkTag?: (articleId: string, tag: string) => void;
}) {
  const { t } = useI18n();
  const [tagDraft, setTagDraft] = useState('');
  const meta = bookmarkCollections.items[articleId];
  const activeFolderName = meta?.folderId
    ? bookmarkCollections.folders.find(f => f.id === meta.folderId)?.name
    : undefined;
  const tagCount = meta?.tags?.length ?? 0;

  return (
    <div className="mb-4 space-y-2">
      <button
        ref={buttonRef}
        type="button"
        data-testid="reader-bookmark-organize-toggle"
        aria-expanded={open}
        onClick={onToggleOpen}
        className="choice-pill inline-flex min-h-9 items-center gap-1.5 px-3 text-xs font-semibold"
      >
        <Folder size={13} className="text-[var(--accent)]" aria-hidden="true" />
        <span>
          {activeFolderName || t('bookmarkOrganizeBtn')}
          {tagCount > 0 ? ` · ${tagCount} ${t('bookmarkTagsLabel')}` : ''}
        </span>
      </button>
      {open && (
        <div
          data-testid="reader-bookmark-organize"
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--panel-2)] px-3 py-2 text-xs"
        >
          {onSetBookmarkFolder && (
            <select
              data-testid="reader-bookmark-folder-select"
              aria-label={t('bookmarkFolderLabel')}
              value={meta?.folderId ?? ''}
              onChange={e => onSetBookmarkFolder(articleId, e.target.value || undefined)}
              className="preference-input min-h-8 rounded-full px-2.5 text-xs font-semibold"
            >
              <option value="">{t('bookmarkNoFolder')}</option>
              {bookmarkCollections.folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          )}
          {(meta?.tags ?? []).map(tag => (
            <span
              key={tag}
              className="inline-flex items-center gap-0.5 rounded-full bg-[var(--control)] px-2 py-0.5 font-medium text-[var(--accent)]"
            >
              #{tag}
              {onRemoveBookmarkTag && (
                <button
                  type="button"
                  onClick={() => onRemoveBookmarkTag(articleId, tag)}
                  aria-label={`#${tag} ${t('sourcesDelete')}`}
                  className="ml-0.5 text-[var(--muted)] hover:text-rose-500"
                >
                  <X size={11} aria-hidden="true" />
                </button>
              )}
            </span>
          ))}
          {onAddBookmarkTag && (
            <form
              onSubmit={e => {
                e.preventDefault();
                if (!tagDraft.trim()) return;
                onAddBookmarkTag(articleId, tagDraft);
                setTagDraft('');
              }}
              className="inline-flex items-center gap-1"
            >
              <Tag size={12} className="text-[var(--muted)]" aria-hidden="true" />
              <input
                type="text"
                data-testid="reader-bookmark-tag-input"
                value={tagDraft}
                onChange={e => setTagDraft(e.target.value)}
                placeholder={t('bookmarkTagPlaceholder')}
                className="preference-input min-h-8 w-28 rounded-full px-2.5 text-xs sm:w-36"
              />
              <button
                type="submit"
                data-testid="reader-bookmark-tag-add"
                disabled={!tagDraft.trim()}
                className="choice-pill min-h-8 px-2.5 text-xs disabled:opacity-50"
              >
                +
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
