export interface WelcomeBeat {
  id: string;
  language: string;
  text: string;
  durationMs: number;
  dir: 'ltr' | 'rtl';
  fontFamily: string;
}

export const WELCOME_SEQUENCE: WelcomeBeat[] = [
  {
    id: 'en-open',
    language: 'English',
    text: 'WELCOME',
    durationMs: 500,
    dir: 'ltr',
    fontFamily: '"Cormorant Garamond", Georgia, serif',
  },
  {
    id: 'ja',
    language: 'Japanese',
    text: 'ようこそ',
    durationMs: 300,
    dir: 'ltr',
    fontFamily: '"Noto Sans JP", "Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'ru',
    language: 'Russian',
    text: 'ДОБРО ПОЖАЛОВАТЬ',
    durationMs: 300,
    dir: 'ltr',
    fontFamily: '"Cormorant Garamond", "Plus Jakarta Sans", serif',
  },
  {
    id: 'ur',
    language: 'Urdu',
    text: 'خوش آمدید',
    durationMs: 300,
    dir: 'rtl',
    fontFamily: '"Noto Nastaliq Urdu", serif',
  },
  {
    id: 'zh',
    language: 'Chinese',
    text: '欢迎',
    durationMs: 300,
    dir: 'ltr',
    fontFamily: '"Noto Sans SC", "Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'hi',
    language: 'Hindi',
    text: 'स्वागत है',
    durationMs: 300,
    dir: 'ltr',
    fontFamily: '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif',
  },
  {
    id: 'en-final',
    language: 'English',
    text: 'WELCOME',
    durationMs: 1000,
    dir: 'ltr',
    fontFamily: '"Cormorant Garamond", Georgia, serif',
  },
];

export function getTotalWelcomeDurationMs(
  sequence: WelcomeBeat[] = WELCOME_SEQUENCE
): number {
  return sequence.reduce((sum, item) => sum + item.durationMs, 0);
}

export function getBeatAtElapsedMs(
  elapsedMs: number,
  sequence: WelcomeBeat[] = WELCOME_SEQUENCE
): { index: number; beat: WelcomeBeat; completed: boolean } {
  if (sequence.length === 0) {
    throw new Error('WELCOME_SEQUENCE must not be empty');
  }
  let acc = 0;
  for (let i = 0; i < sequence.length; i++) {
    acc += sequence[i].durationMs;
    if (elapsedMs < acc) {
      return { index: i, beat: sequence[i], completed: false };
    }
  }
  return {
    index: sequence.length - 1,
    beat: sequence[sequence.length - 1],
    completed: true,
  };
}

export interface ScrollBackGuardInput {
  scrollY: number;
  accumulatedUpDelta: number;
  msSinceLastNonZeroScroll: number;
  thresholdPx?: number;
  settleDelayMs?: number;
}

export function shouldTriggerScrollBackToIntro({
  scrollY,
  accumulatedUpDelta,
  msSinceLastNonZeroScroll,
  thresholdPx = 65,
  settleDelayMs = 300,
}: ScrollBackGuardInput): boolean {
  if (scrollY > 2) return false;
  if (msSinceLastNonZeroScroll < settleDelayMs) return false;
  return accumulatedUpDelta >= thresholdPx;
}

