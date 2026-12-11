export interface BalletIngredientSpec {
  id: string;
  label: string;
  sublabel: string;
  src?: string;
  customKind?: 'ghee' | 'masala';
  /** Desktop coordinates (% from stage center: -50..50) */
  startX: number;
  startY: number;
  startRotate: number;
  startScale: number;
  /** Target convergence offset relative to center dish */
  endX: number;
  endY: number;
  endRotate: number;
  endScale: number;
  widthPx: number;
  zIndex: number;
  /** When this ingredient begins & finishes converging (0..1) */
  convergeStart: number;
  convergeEnd: number;
  /** Label anchor relative to ingredient center */
  labelAlign: 'left' | 'right';
  labelOffsetX: number;
  labelOffsetY: number;
  mobileVisible: boolean;
  mobileX: number;
  mobileY: number;
  mobileWidthPx: number;
}

export const BIRYANI_INGREDIENTS: BalletIngredientSpec[] = [
  {
    id: 'rice',
    label: 'Long-grain basmati rice',
    sublabel: 'Aged Dehraduni grains',
    src: '/assets/ingredients/rice_cascade.webp',
    startX: 0,
    startY: 2,
    startRotate: -2,
    startScale: 1,
    endX: 0,
    endY: 4,
    endRotate: 0,
    endScale: 0.36,
    widthPx: 230,
    zIndex: 14,
    convergeStart: 0.1,
    convergeEnd: 0.62,
    labelAlign: 'right',
    labelOffsetX: 118,
    labelOffsetY: 165,
    mobileVisible: true,
    mobileX: 2,
    mobileY: -2,
    mobileWidthPx: 136,
  },
  {
    id: 'chicken_1',
    label: 'Marinated chicken',
    sublabel: '24-hour saffron yogurt',
    src: '/assets/ingredients/chicken_1.webp',
    startX: -11,
    startY: -26,
    startRotate: -8,
    startScale: 1,
    endX: -4,
    endY: 2,
    endRotate: 6,
    endScale: 0.34,
    widthPx: 142,
    zIndex: 18,
    convergeStart: 0.14,
    convergeEnd: 0.64,
    labelAlign: 'left',
    labelOffsetX: -125,
    labelOffsetY: -28,
    mobileVisible: true,
    mobileX: -26,
    mobileY: -22,
    mobileWidthPx: 88,
  },
  {
    id: 'chicken_2',
    label: 'Dum spiced cuts',
    sublabel: 'Char-kissed thigh fillet',
    src: '/assets/ingredients/chicken_2.webp',
    startX: 20,
    startY: 14,
    startRotate: 10,
    startScale: 1,
    endX: 5,
    endY: 5,
    endRotate: -6,
    endScale: 0.34,
    widthPx: 136,
    zIndex: 17,
    convergeStart: 0.18,
    convergeEnd: 0.66,
    labelAlign: 'right',
    labelOffsetX: 125,
    labelOffsetY: 24,
    mobileVisible: true,
    mobileX: 27,
    mobileY: 16,
    mobileWidthPx: 86,
  },
  {
    id: 'birista',
    label: 'Fried onions (birista)',
    sublabel: 'Slow-caramelized shallots',
    src: '/assets/ingredients/birista.webp',
    startX: 18,
    startY: -17,
    startRotate: -5,
    startScale: 1,
    endX: 0,
    endY: -2,
    endRotate: 4,
    endScale: 0.3,
    widthPx: 144,
    zIndex: 20,
    convergeStart: 0.24,
    convergeEnd: 0.7,
    labelAlign: 'right',
    labelOffsetX: 135,
    labelOffsetY: -20,
    mobileVisible: true,
    mobileX: 24,
    mobileY: -17,
    mobileWidthPx: 88,
  },
  {
    id: 'lemon',
    label: 'Fresh lime',
    sublabel: 'Kagzi citrus finish',
    src: '/assets/ingredients/lemon.webp',
    startX: 9,
    startY: -33,
    startRotate: -12,
    startScale: 1,
    endX: 7,
    endY: -3,
    endRotate: 14,
    endScale: 0.32,
    widthPx: 108,
    zIndex: 22,
    convergeStart: 0.3,
    convergeEnd: 0.72,
    labelAlign: 'right',
    labelOffsetX: 122,
    labelOffsetY: -16,
    mobileVisible: true,
    mobileX: 20,
    mobileY: -34,
    mobileWidthPx: 68,
  },
  {
    id: 'mint',
    label: 'Fresh mint leaves',
    sublabel: 'Garden pudina sprigs',
    src: '/assets/ingredients/mint.webp',
    startX: -22,
    startY: 1,
    startRotate: -14,
    startScale: 1,
    endX: -3,
    endY: 2,
    endRotate: 8,
    endScale: 0.3,
    widthPx: 112,
    zIndex: 23,
    convergeStart: 0.36,
    convergeEnd: 0.74,
    labelAlign: 'left',
    labelOffsetX: -125,
    labelOffsetY: -10,
    mobileVisible: true,
    mobileX: -29,
    mobileY: -1,
    mobileWidthPx: 72,
  },
  {
    id: 'coriander',
    label: 'Coriander leaves',
    sublabel: 'Dewy dhania fronds',
    src: '/assets/ingredients/coriander.webp',
    startX: -19,
    startY: 17,
    startRotate: 12,
    startScale: 1,
    endX: 1,
    endY: -2,
    endRotate: -10,
    endScale: 0.28,
    widthPx: 108,
    zIndex: 24,
    convergeStart: 0.4,
    convergeEnd: 0.76,
    labelAlign: 'left',
    labelOffsetX: -135,
    labelOffsetY: 10,
    mobileVisible: false,
    mobileX: -24,
    mobileY: 18,
    mobileWidthPx: 68,
  },
  {
    id: 'chillies',
    label: 'Green chillies',
    sublabel: 'Slit emerald heat',
    src: '/assets/ingredients/chillies.webp',
    startX: 24,
    startY: -2,
    startRotate: 14,
    startScale: 1,
    endX: 4,
    endY: -1,
    endRotate: -18,
    endScale: 0.28,
    widthPx: 84,
    zIndex: 25,
    convergeStart: 0.38,
    convergeEnd: 0.74,
    labelAlign: 'right',
    labelOffsetX: 110,
    labelOffsetY: -8,
    mobileVisible: true,
    mobileX: 29,
    mobileY: -1,
    mobileWidthPx: 54,
  },
  {
    id: 'whole_spices',
    label: 'Whole spices',
    sublabel: 'Green cardamom & star anise',
    src: '/assets/ingredients/whole_spices.webp',
    startX: -13,
    startY: 32,
    startRotate: -6,
    startScale: 1,
    endX: -2,
    endY: 4,
    endRotate: 8,
    endScale: 0.28,
    widthPx: 124,
    zIndex: 16,
    convergeStart: 0.22,
    convergeEnd: 0.68,
    labelAlign: 'left',
    labelOffsetX: -138,
    labelOffsetY: 22,
    mobileVisible: true,
    mobileX: -25,
    mobileY: 27,
    mobileWidthPx: 74,
  },
  {
    id: 'saffron',
    label: 'Saffron strands',
    sublabel: 'Pampore Kashmiri kesar',
    src: '/assets/ingredients/saffron.webp',
    startX: -20,
    startY: -13,
    startRotate: 8,
    startScale: 1,
    endX: 0,
    endY: -1,
    endRotate: 0,
    endScale: 0.26,
    widthPx: 82,
    zIndex: 26,
    convergeStart: 0.3,
    convergeEnd: 0.7,
    labelAlign: 'left',
    labelOffsetX: -120,
    labelOffsetY: -14,
    mobileVisible: false,
    mobileX: -14,
    mobileY: -34,
    mobileWidthPx: 52,
  },
  {
    id: 'ghee_masala',
    label: 'Ghee & biryani masala',
    sublabel: 'Clarified butter & roasted spice',
    customKind: 'masala',
    startX: 17,
    startY: 34,
    startRotate: -4,
    startScale: 1,
    endX: 0,
    endY: 2,
    endRotate: 12,
    endScale: 0.26,
    widthPx: 108,
    zIndex: 15,
    convergeStart: 0.28,
    convergeEnd: 0.7,
    labelAlign: 'right',
    labelOffsetX: 120,
    labelOffsetY: 18,
    mobileVisible: false,
    mobileX: 20,
    mobileY: 30,
    mobileWidthPx: 68,
  },
];

export type BalletPhase = 'ballet' | 'assembly' | 'masterpiece';

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeInOutSine(t: number): number {
  const x = clamp01(t);
  const v = -(Math.cos(Math.PI * x) - 1) / 2;
  return v === 0 ? 0 : v;
}

export function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

export function easeOutBackSubtle(t: number): number {
  const x = clamp01(t);
  const c1 = 1.15;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export const AUTO_BALLET_TIMING = {
  balletCrestMs: 150,
  assembleMs: 2800,
  masterpieceHoldMs: 1900,
  bloomBackMs: 2400,
  tailSettleMs: 150,
} as const;

export const AUTO_BALLET_CYCLE_MS =
  AUTO_BALLET_TIMING.balletCrestMs +
  AUTO_BALLET_TIMING.assembleMs +
  AUTO_BALLET_TIMING.masterpieceHoldMs +
  AUTO_BALLET_TIMING.bloomBackMs +
  AUTO_BALLET_TIMING.tailSettleMs;

export interface AutoBalletFrameState {
  /** Normalized assembly progress: 0 = fanned ballet, 1 = plated masterpiece */
  progress: number;
  /** +1 when swirling clockwise inward, -1 when blooming counter-clockwise outward */
  swirlDirection: 1 | -1;
}

/**
 * Computes continuous, zero-stall choreography state across the full cycle:
 * - Immediate gentle floating lead-in (never freezes)
 * - Sweeping curved inward convergence (0 -> 1, swirl +1)
 * - Living masterpiece breathing window (1)
 * - Graceful counter-curved blossom back out (1 -> 0, swirl -1)
 */
export function computeProBalletState(
  elapsedMs: number,
  timing = AUTO_BALLET_TIMING
): AutoBalletFrameState {
  const cycleMs =
    timing.balletCrestMs +
    timing.assembleMs +
    timing.masterpieceHoldMs +
    timing.bloomBackMs +
    timing.tailSettleMs;
  if (cycleMs <= 0) {
    return { progress: 0, swirlDirection: 1 };
  }

  const normalized = ((elapsedMs % cycleMs) + cycleMs) % cycleMs;
  const assembleStart = timing.balletCrestMs;
  const assembleEnd = assembleStart + timing.assembleMs;
  const holdEnd = assembleEnd + timing.masterpieceHoldMs;
  const bloomEnd = holdEnd + timing.bloomBackMs;

  if (normalized < assembleStart) {
    const t = normalized / Math.max(1, assembleStart);
    return { progress: easeInOutSine(t) * 0.02, swirlDirection: 1 };
  }

  if (normalized < assembleEnd) {
    const t = (normalized - assembleStart) / Math.max(1, timing.assembleMs);
    return { progress: 0.02 + easeInOutSine(t) * 0.98, swirlDirection: 1 };
  }

  if (normalized < holdEnd) {
    return { progress: 1, swirlDirection: 1 };
  }

  if (normalized < bloomEnd) {
    const t = (normalized - holdEnd) / Math.max(1, timing.bloomBackMs);
    return { progress: 1 - easeInOutSine(t) * 0.98, swirlDirection: -1 };
  }

  const t = (normalized - bloomEnd) / Math.max(1, timing.tailSettleMs);
  return { progress: (1 - easeInOutSine(t)) * 0.02, swirlDirection: -1 };
}

/**
 * Backwards-compatible scalar helper returning the progress value [0..1].
 */
export function computeAutoBalletProgress(
  elapsedMs: number,
  timing = AUTO_BALLET_TIMING
): number {
  return computeProBalletState(elapsedMs, timing).progress;
}

/**
 * Evaluates a sweeping curved spiral-Bezier trajectory around stage center (0, 0),
 * combining a quadratic Bezier tangential arc with a smooth golden vortex rotation.
 */
export function computeCurvedTrajectory(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  t: number,
  swirlDirection: 1 | -1,
  curvature = 0.78
): { x: number; y: number } {
  const u = clamp01(t);
  const mx = (startX + endX) * 0.5;
  const my = (startY + endY) * 0.5;

  const radialLen = Math.hypot(startX, startY);
  let tx = -startY;
  let ty = startX;
  if (radialLen < 12) {
    tx = 88;
    ty = -42;
  }

  const cx = mx + tx * swirlDirection * curvature;
  const cy = my + ty * swirlDirection * curvature;

  const inv = 1 - u;
  const bx = inv * inv * startX + 2 * inv * u * cx + u * u * endX;
  const by = inv * inv * startY + 2 * inv * u * cy + u * u * endY;

  // Additional graceful orbital twist mid-flight for cinema-grade curved sweep
  const twistAngle = swirlDirection * Math.sin(Math.PI * u) * 0.34;
  const cosA = Math.cos(twistAngle);
  const sinA = Math.sin(twistAngle);
  return {
    x: bx * cosA - by * sinA,
    y: bx * sinA + by * cosA,
  };
}

export function getBalletPhase(progress: number): BalletPhase {
  const p = clamp01(progress);
  if (p < 0.16) return 'ballet';
  if (p < 0.72) return 'assembly';
  return 'masterpiece';
}

export function getIngredientProgress(
  globalProgress: number,
  convergeStart: number,
  convergeEnd: number
): number {
  if (convergeEnd <= convergeStart) return clamp01(globalProgress);
  // Compress stagger slightly so outer spices start gliding immediately without waiting stationary
  const activeStart = convergeStart * 0.28;
  const activeEnd = Math.max(activeStart + 0.2, Math.min(0.84, convergeEnd));
  return easeInOutSine((globalProgress - activeStart) / (activeEnd - activeStart));
}

export function computeMasterpieceReveal(globalProgress: number): {
  opacity: number;
  scale: number;
  textOpacity: number;
} {
  const p = clamp01(globalProgress);
  const plateT = easeInOutSine((p - 0.58) / (0.82 - 0.58));
  const settledScale = plateT <= 0 ? 0.84 : lerp(0.84, 1, easeOutBackSubtle(plateT));
  const textT = easeInOutSine((p - 0.72) / (0.92 - 0.72));
  return {
    opacity: plateT,
    scale: settledScale,
    textOpacity: textT,
  };
}
