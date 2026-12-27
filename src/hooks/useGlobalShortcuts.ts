import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { shouldHandleGlobalShortcut } from '../lib/ui/keyboardShortcuts';
import type { AppTab, NewsArticle } from '../types/news';
import type { AppLocation } from './useAppNavigation';

export function useGlobalShortcuts({
  onboarded,
  activeTab,
  activeArticle,
  briefingOpen,
  reducedMotion,
  navigate,
  fetchLatest,
}: {
  onboarded: boolean;
  activeTab: AppTab;
  activeArticle: NewsArticle | null;
  briefingOpen: boolean;
  reducedMotion: boolean;
  navigate: (next: Partial<AppLocation>, opts?: { replace?: boolean }) => void;
  fetchLatest: MutableRefObject<(force?: boolean) => Promise<void>>;
}) {
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);
  const [shortcutsClosing, setShortcutsClosing] = useState(false);
  const shortcutsCloseTimerRef = useRef<number | undefined>(undefined);
  const [pendingSearchFocus, setPendingSearchFocus] = useState(0);

  useEffect(() => () => window.clearTimeout(shortcutsCloseTimerRef.current), []);

  const closeShortcutsHelp = useCallback(() => {
    if (!showShortcutsHelp || shortcutsClosing) return;
    if (reducedMotion) {
      setShowShortcutsHelp(false);
      return;
    }
    setShortcutsClosing(true);
    shortcutsCloseTimerRef.current = window.setTimeout(() => {
      setShowShortcutsHelp(false);
      setShortcutsClosing(false);
    }, 180);
  }, [showShortcutsHelp, shortcutsClosing, reducedMotion]);

  const openQuickSearch = useCallback(() => {
    setShowShortcutsHelp(false);
    setShowCommandPalette(false);
    setShortcutsClosing(false);
    navigate({ tab: 'discover' });
    setPendingSearchFocus(n => n + 1);
  }, [navigate]);

  const openCommandPalette = useCallback(() => {
    setShowShortcutsHelp(false);
    setShortcutsClosing(false);
    setShowCommandPalette(true);
  }, []);

  const closeCommandPalette = useCallback(() => {
    setShowCommandPalette(false);
  }, []);

  useEffect(() => {
    if (activeTab !== 'discover' || pendingSearchFocus === 0) return;
    let cancelled = false;
    const focusSearch = () => {
      if (cancelled) return;
      const input = document.getElementById('discover-search-input') as HTMLInputElement | null;
      if (input) {
        input.focus();
        input.select();
      }
    };
    const raf = window.requestAnimationFrame(focusSearch);
    const timer = window.setTimeout(focusSearch, 120);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [activeTab, pendingSearchFocus]);

  useEffect(() => {
    if (!onboarded || activeArticle || briefingOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && showCommandPalette) {
        event.preventDefault();
        closeCommandPalette();
        return;
      }
      if (event.key === 'Escape' && showShortcutsHelp) {
        event.preventDefault();
        closeShortcutsHelp();
        return;
      }
      // Cmd/Ctrl+K opens the Command Palette (handled before the modifier guard).
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey) {
        event.preventDefault();
        if (showCommandPalette) closeCommandPalette();
        else openCommandPalette();
        return;
      }
      if (!shouldHandleGlobalShortcut(event)) return;
      if (event.key === '/') {
        event.preventDefault();
        openQuickSearch();
      } else if (event.key === '?') {
        event.preventDefault();
        if (showShortcutsHelp) closeShortcutsHelp();
        else setShowShortcutsHelp(true);
      } else if (event.key === 'r' && activeTab === 'home' && !showShortcutsHelp && !showCommandPalette) {
        event.preventDefault();
        void fetchLatest.current(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    onboarded,
    activeArticle,
    briefingOpen,
    showShortcutsHelp,
    showCommandPalette,
    activeTab,
    openQuickSearch,
    openCommandPalette,
    closeCommandPalette,
    closeShortcutsHelp,
    fetchLatest,
  ]);

  return {
    showShortcutsHelp,
    setShowShortcutsHelp,
    showCommandPalette,
    openCommandPalette,
    closeCommandPalette,
    shortcutsClosing,
    closeShortcutsHelp,
    openQuickSearch,
  };
}
