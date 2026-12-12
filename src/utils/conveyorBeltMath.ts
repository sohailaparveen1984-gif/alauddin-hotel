export interface StadiumPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  angleDeg: number;
}

export interface BeltPlatePose {
  xPercent: number;
  yPercent: number;
  scale: number;
  zIndex: number;
  isFront: boolean;
}

export interface BeltSlatSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  cx: number;
  cy: number;
}

export interface DishRingTheme {
  ring: string;
  glow: string;
  dot: string;
  label: string;
}

export const DISH_RING_THEMES: Record<string, DishRingTheme> = {
  'Chicken Biryani': {
    ring: '#E09F3E',
    glow: 'rgba(224, 159, 62, 0.34)',
    dot: '#E09F3E',
    label: 'Saffron Ember',
  },
  'Chicken Korma': {
    ring: '#D4A359',
    glow: 'rgba(212, 163, 89, 0.32)',
    dot: '#D4A359',
    label: 'Shahi Badami',
  },
  'Chicken Tikka': {
    ring: '#D95338',
    glow: 'rgba(217, 83, 56, 0.34)',
    dot: '#D95338',
    label: 'Tandoor Char',
  },
  'Chicken Changezi': {
    ring: '#B8333D',
    glow: 'rgba(184, 51, 61, 0.34)',
    dot: '#B8333D',
    label: 'Old Delhi Ruby',
  },
};

const DEFAULT_RING_THEME: DishRingTheme = {
  ring: '#B39455',
  glow: 'rgba(179, 148, 85, 0.3)',
  dot: '#B39455',
  label: 'Royal Reserve',
};

export function getDishRingTheme(dishName: string): DishRingTheme {
  return DISH_RING_THEMES[dishName] ?? DEFAULT_RING_THEME;
}

export function wrapUnit(u: number): number {
  const mod = u % 1;
  return mod < 0 ? mod + 1 : mod;
}

/**
 * Samples a closed stadium (racetrack) curve centered at (0, 0).
 * Top straightaway moves left -> right, right curve down, bottom straightaway right -> left, left curve up.
 */
export function sampleStadiumPoint(
  uInput: number,
  straightLen: number,
  radius: number
): StadiumPoint {
  const u = wrapUnit(uInput);
  const L = Math.max(0, straightLen);
  const R = Math.max(1, radius);
  const arcLen = Math.PI * R;
  const totalLen = 2 * L + 2 * arcLen;
  const s = u * totalLen;
  const halfL = L / 2;

  // 1. Top straightaway: (-halfL, -R) -> (+halfL, -R)
  if (s < L) {
    return {
      x: -halfL + s,
      y: -R,
      nx: 0,
      ny: -1,
      angleDeg: 0,
    };
  }

  // 2. Right semicircle: theta -PI/2 -> +PI/2
  if (s < L + arcLen) {
    const theta = -Math.PI / 2 + (s - L) / R;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    return {
      x: halfL + R * cos,
      y: R * sin,
      nx: cos,
      ny: sin,
      angleDeg: ((theta + Math.PI / 2) * 180) / Math.PI,
    };
  }

  // 3. Bottom straightaway: (+halfL, +R) -> (-halfL, +R)
  if (s < 2 * L + arcLen) {
    const dist = s - (L + arcLen);
    return {
      x: halfL - dist,
      y: R,
      nx: 0,
      ny: 1,
      angleDeg: 180,
    };
  }

  // 4. Left semicircle: theta +PI/2 -> +3PI/2
  const theta = Math.PI / 2 + (s - (2 * L + arcLen)) / R;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  return {
    x: -halfL + R * cos,
    y: R * sin,
    nx: cos,
    ny: sin,
    angleDeg: ((theta + Math.PI / 2) * 180) / Math.PI,
  };
}

/**
 * Computes percentage coordinates and subtle 2.5D depth scaling for a plate on the belt.
 * ViewBox is 1000 x 480 centered at (500, 240).
 */
export function computePlatePose(
  index: number,
  total: number,
  phase: number,
  straightLen = 420,
  trackRadius = 122,
  viewWidth = 1000,
  viewHeight = 480
): BeltPlatePose {
  const count = Math.max(1, total);
  const u = wrapUnit(index / count + phase);
  const pt = sampleStadiumPoint(u, straightLen, trackRadius);

  // Subtle vertical foreshortening so the belt reads as an angled overhead conveyor
  const yPersp = pt.y * 0.94;
  const depthRatio = (pt.y + trackRadius) / (2 * trackRadius); // 0 top .. 1 bottom

  const xPercent = ((viewWidth / 2 + pt.x) / viewWidth) * 100;
  const yPercent = ((viewHeight / 2 + yPersp) / viewHeight) * 100;
  const scale = 0.9 + depthRatio * 0.17;
  const zIndex = Math.round(20 + depthRatio * 20);

  return {
    xPercent,
    yPercent,
    scale,
    zIndex,
    isFront: depthRatio >= 0.55,
  };
}

/**
 * Generates curved radial slat rib segments around the black belt track.
 */
export function computeBeltSlats(
  slatCount: number,
  phase: number,
  straightLen = 420,
  innerRadius = 56,
  outerRadius = 188,
  centerX = 500,
  centerY = 240
): BeltSlatSegment[] {
  const midRadius = (innerRadius + outerRadius) / 2;
  const segments: BeltSlatSegment[] = [];

  for (let i = 0; i < slatCount; i++) {
    const u = wrapUnit(i / slatCount + phase);
    const inner = sampleStadiumPoint(u, straightLen, innerRadius);
    const mid = sampleStadiumPoint(wrapUnit(u + 0.012), straightLen, midRadius);
    const outer = sampleStadiumPoint(u, straightLen, outerRadius);

    segments.push({
      x1: centerX + inner.x,
      y1: centerY + inner.y * 0.94,
      cx: centerX + mid.x,
      cy: centerY + mid.y * 0.94,
      x2: centerX + outer.x,
      y2: centerY + outer.y * 0.94,
    });
  }

  return segments;
}

/**
 * Computes closed stadium centerline perimeter and continuous strokeDashoffset for belt slats.
 */
export function computeStadiumPerimeter(straightLen = 420, radius = 121): number {
  const L = Math.max(0, straightLen);
  const R = Math.max(1, radius);
  return 2 * L + 2 * Math.PI * R;
}

export function computeBeltDashOffset(
  phase: number,
  perimeter: number
): number {
  const u = wrapUnit(phase);
  return -(u * Math.max(1, perimeter));
}
