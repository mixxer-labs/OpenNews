import { useEffect, useRef, type RefObject } from 'react';
import type { NewsArticle } from '../../types/news';

export function useReaderModalEffects({
  article,
  showSummary,
  shareCardOpen,
  showTypography,
  bookmarkOrganizeOpen,
  readerRootRef,
  articleRef,
  typographyRef,
  menuRef,
  backButtonRef,
  bookmarkOrganizeButtonRef,
  summaryDialogRef,
  summaryButtonRef,
  onRecordReadingDuration,
  onSelectedQuoteChange,
  onSetShowTypography,
  onSetBookmarkOrganizeOpen,
  onRequestClose,
  onCloseShareCard,
}: {
  article: NewsArticle;
  showSummary: boolean;
  shareCardOpen: boolean;
  showTypography: boolean;
  bookmarkOrganizeOpen: boolean;
  readerRootRef: RefObject<HTMLDivElement | null>;
  articleRef: RefObject<HTMLElement | null>;
  typographyRef: RefObject<HTMLDivElement | null>;
  menuRef: RefObject<HTMLDetailsElement | null>;
  backButtonRef: RefObject<HTMLButtonElement | null>;
  bookmarkOrganizeButtonRef: RefObject<HTMLButtonElement | null>;
  summaryDialogRef: RefObject<HTMLDialogElement | null>;
  summaryButtonRef: RefObject<HTMLButtonElement | null>;
  onRecordReadingDuration: (article: NewsArticle, seconds: number) => void;
  onSelectedQuoteChange: (quote: string) => void;
  onSetShowTypography: (open: boolean) => void;
  onSetBookmarkOrganizeOpen: (open: boolean) => void;
  onRequestClose: () => void;
  onCloseShareCard: () => void;
}) {
  const openTimestampRef = useRef<number>(Date.now());
  const recordedRef = useRef<boolean>(false);
  const openerRef = useRef<HTMLElement | null>(null);
  // Capture the opener during the first render, before child autoFocus
  // (e.g. ReaderSummaryDialog) steals focus during commit.
  const openerCapturedRef = useRef(false);
  if (!openerCapturedRef.current) {
    openerCapturedRef.current = true;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    openTimestampRef.current = Date.now();
    recordedRef.current = false;
    return () => {
      if (!recordedRef.current) {
        const secs = Math.round((Date.now() - openTimestampRef.current) / 1000);
        if (secs >= 3) {
          recordedRef.current = true;
          onRecordReadingDuration(article, secs);
        }
      }
    };
  }, [article, onRecordReadingDuration]);

  useEffect(() => {
    const checkSelection = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !articleRef.current) {
        onSelectedQuoteChange('');
        return;
      }
      const anchor = sel.anchorNode;
      if (!anchor || !articleRef.current.contains(anchor)) {
        onSelectedQuoteChange('');
        return;
      }
      const text = sel.toString().replace(/\s+/g, ' ').trim();
      onSelectedQuoteChange(text.length >= 12 && text.length <= 420 ? text : '');
    };
    document.addEventListener('selectionchange', checkSelection);
    return () => document.removeEventListener('selectionchange', checkSelection);
  }, [articleRef, onSelectedQuoteChange]);

  useEffect(() => {
    const dismiss = (event: PointerEvent) => {
      if (menuRef.current?.open && event.target instanceof Node && !menuRef.current.contains(event.target)) {
        menuRef.current.open = false;
      }
      if (showTypography && typographyRef.current && event.target instanceof Node && !typographyRef.current.contains(event.target)) {
        onSetShowTypography(false);
      }
    };
    document.addEventListener('pointerdown', dismiss, true);
    return () => document.removeEventListener('pointerdown', dismiss, true);
  }, [showTypography, menuRef, typographyRef, onSetShowTypography]);

  useEffect(() => {
    backButtonRef.current?.focus();
    return () => {
      const target = openerRef.current;
      openerRef.current = null;
      if (target && target.isConnected) target.focus({ preventScroll: true });
    };
  }, [backButtonRef]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (showSummary) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (shareCardOpen) {
          onCloseShareCard();
          return;
        }
        if (showTypography) {
          onSetShowTypography(false);
          typographyRef.current?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
          return;
        }
        if (menuRef.current?.open) {
          menuRef.current.open = false;
          menuRef.current.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
          return;
        }
        if (bookmarkOrganizeOpen) {
          onSetBookmarkOrganizeOpen(false);
          bookmarkOrganizeButtonRef.current?.focus({ preventScroll: true });
          return;
        }
        onRequestClose();
        return;
      }
      if (event.key !== 'Tab' || showSummary || shareCardOpen) return;
      const root = readerRootRef.current;
      if (!root) return;
      const focusables = Array.from(
        root.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter(el => el.offsetParent !== null && !el.closest('dialog:not([open])'));
      if (focusables.length < 2) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    showSummary,
    shareCardOpen,
    showTypography,
    bookmarkOrganizeOpen,
    readerRootRef,
    typographyRef,
    menuRef,
    bookmarkOrganizeButtonRef,
    onSetShowTypography,
    onSetBookmarkOrganizeOpen,
    onRequestClose,
    onCloseShareCard,
  ]);

  useEffect(() => {
    const dialog = summaryDialogRef.current;
    if (showSummary && !dialog?.open) dialog?.showModal();
    if (!showSummary && dialog?.open) {
      dialog.close();
      summaryButtonRef.current?.focus({ preventScroll: true });
    }
  }, [showSummary, summaryDialogRef, summaryButtonRef]);
}
