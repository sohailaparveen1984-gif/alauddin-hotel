export interface CursorSpawnState {
  lastX: number;
  lastY: number;
  lastSpawnAt: number;
  lastTouchX: number | null;
  lastTouchY: number | null;
  lastTouchAt: number;
  lastScrollY: number;
}

export function createInitialCursorSpawnState(initialScrollY = 0): CursorSpawnState {
  return {
    lastX: -999,
    lastY: -999,
    lastSpawnAt: 0,
    lastTouchX: null,
    lastTouchY: null,
    lastTouchAt: 0,
    lastScrollY: initialScrollY,
  };
}

export function shouldSpawnAtPoint(
  state: CursorSpawnState,
  x: number,
  y: number,
  now: number,
  minDistance = 24,
  minIntervalMs = 70
): boolean {
  const dist = Math.hypot(x - state.lastX, y - state.lastY);
  if (dist < minDistance && now - state.lastSpawnAt < minIntervalMs) {
    return false;
  }
  state.lastX = x;
  state.lastY = y;
  state.lastSpawnAt = now;
  return true;
}

/**
 * Resolves where a dish particle should spawn during touch-scroll or mobile momentum scrolling.
 * Anchors to the active finger coordinates when known, or falls back to the lower thumb zone on coarse touch screens.
 */
export function resolveTouchScrollSpawnPoint(
  state: CursorSpawnState,
  currentScrollY: number,
  now: number,
  viewportWidth: number,
  viewportHeight: number,
  isCoarsePointer: boolean
): { x: number; y: number } | null {
  const scrollDelta = Math.abs(currentScrollY - state.lastScrollY);
  if (scrollDelta < 22) {
    return null;
  }

  const recentTouch = state.lastTouchAt > 0 && now - state.lastTouchAt < 2600;
  if (!recentTouch && !isCoarsePointer) {
    state.lastScrollY = currentScrollY;
    return null;
  }

  if (now - state.lastSpawnAt < 65) {
    return null;
  }

  state.lastScrollY = currentScrollY;
  state.lastSpawnAt = now;

  const baseX = state.lastTouchX ?? Math.round(viewportWidth * 0.5);
  const baseY = state.lastTouchY ?? Math.round(viewportHeight * 0.68);
  state.lastX = baseX;
  state.lastY = baseY;

  return { x: baseX, y: baseY };
}
