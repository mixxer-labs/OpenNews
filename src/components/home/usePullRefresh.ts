import { useCallback, useRef, useState } from 'react';
import { computePullState, PULL_REFRESH_THRESHOLD } from '../../lib/ui/pullPhysics';

export function usePullRefresh({
  hasActiveSources,
  isLoading,
  onRefresh,
}: {
  hasActiveSources: boolean;
  isLoading: boolean;
  onRefresh: (force?: boolean) => Promise<void>;
}) {
  const gesture = useRef<{ x: number; y: number; distance: number } | null>(null);
  const pullIndicator = useRef<HTMLDivElement>(null);
  const feedBody = useRef<HTMLDivElement>(null);
  const [gestureRefresh, setGestureRefresh] = useState(false);

  const resetPull = useCallback(() => {
    gesture.current = null;
    const indicator = pullIndicator.current;
    if (indicator) {
      indicator.style.removeProperty('--pull-distance');
      indicator.style.removeProperty('--pull-progress');
      delete indicator.dataset.pulling;
      delete indicator.dataset.visible;
      delete indicator.dataset.ready;
    }
    const body = feedBody.current;
    if (body) {
      body.style.removeProperty('--feed-pull-y');
      delete body.dataset.pulling;
    }
  }, []);

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    if (!hasActiveSources || window.scrollY > 1 || isLoading || gestureRefresh || event.touches.length !== 1) return;
    const { clientX, clientY } = event.touches[0];
    gesture.current = { x: clientX, y: clientY, distance: 0 };
    pullIndicator.current?.setAttribute('data-pulling', '');
    feedBody.current?.setAttribute('data-pulling', '');
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLElement>) => {
    const start = gesture.current;
    if (!start) return;
    if (window.scrollY > 1 || event.touches.length !== 1) {
      resetPull();
      return;
    }
    const { clientX, clientY } = event.touches[0];
    const dy = clientY - start.y;
    if (dy < -8 || Math.abs(clientX - start.x) > Math.max(12, dy)) {
      resetPull();
      return;
    }
    start.distance = Math.max(0, dy);
    const pull = computePullState(start.distance, PULL_REFRESH_THRESHOLD);
    const indicator = pullIndicator.current;
    if (indicator) {
      indicator.toggleAttribute('data-visible', pull.distance > 0);
      indicator.toggleAttribute('data-ready', pull.ready);
      indicator.style.setProperty('--pull-distance', `${pull.indicatorOffset}px`);
      indicator.style.setProperty('--pull-progress', String(pull.progress));
    }
    const body = feedBody.current;
    if (body) {
      body.style.setProperty('--feed-pull-y', `${pull.contentShift}px`);
    }
  };

  const handleTouchEnd = () => {
    const shouldRefresh = (gesture.current?.distance ?? 0) >= PULL_REFRESH_THRESHOLD;
    resetPull();
    if (shouldRefresh && !isLoading && hasActiveSources) {
      setGestureRefresh(true);
      void Promise.resolve(onRefresh(true)).finally(() => setGestureRefresh(false));
    }
  };

  return {
    pullIndicator,
    feedBody,
    gestureRefresh,
    resetPull,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
