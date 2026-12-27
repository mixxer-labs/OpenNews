import { act, fireEvent, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useGlobalShortcuts } from '../../hooks/useGlobalShortcuts';
import type { AppTab } from '../../types/news';

function setup(activeTab: AppTab = 'home') {
  const navigate = vi.fn();
  const fetchLatest = { current: vi.fn().mockResolvedValue(undefined) };
  const hook = renderHook(() => useGlobalShortcuts({
    onboarded: true,
    activeTab,
    activeArticle: null,
    briefingOpen: false,
    reducedMotion: true,
    navigate,
    fetchLatest,
  }));
  return { hook, navigate, fetchLatest };
}

describe('Issue #429 & v0.6.0 Cmd/Ctrl+K command palette and / quick search', () => {
  it('toggles Command Palette on Ctrl+K and Cmd+K and closes on Escape', () => {
    const { hook } = setup();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(hook.result.current.showCommandPalette).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(hook.result.current.showCommandPalette).toBe(false);
    fireEvent.keyDown(window, { key: 'K', metaKey: true });
    expect(hook.result.current.showCommandPalette).toBe(true);
  });

  it('ignores Alt+K and plain k', () => {
    const { hook, navigate } = setup();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true, altKey: true });
    fireEvent.keyDown(window, { key: 'k' });
    expect(navigate).not.toHaveBeenCalled();
    expect(hook.result.current.showCommandPalette).toBe(false);
  });

  it('keeps the unmodified / shortcut working', () => {
    const { navigate } = setup();
    fireEvent.keyDown(window, { key: '/' });
    expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
  });

  it('focuses the Discover search input once / triggers quick search', async () => {
    const { hook, navigate } = setup('discover');
    const input = document.createElement('input');
    input.id = 'discover-search-input';
    document.body.appendChild(input);
    try {
      fireEvent.keyDown(window, { key: '/' });
      expect(navigate).toHaveBeenCalledWith({ tab: 'discover' });
      act(() => { hook.rerender(); });
      await vi.waitFor(() => expect(document.activeElement).toBe(input));
    } finally {
      input.remove();
    }
  });
});
