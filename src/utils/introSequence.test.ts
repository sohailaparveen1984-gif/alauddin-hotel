import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WELCOME_SEQUENCE,
  getBeatAtElapsedMs,
  getTotalWelcomeDurationMs,
  shouldTriggerScrollBackToIntro,
} from './introSequence';

test('WELCOME_SEQUENCE preserves exact languages, order, and durations', () => {
  assert.equal(WELCOME_SEQUENCE.length, 7);
  assert.deepEqual(
    WELCOME_SEQUENCE.map((b) => [b.text, b.durationMs]),
    [
      ['WELCOME', 500],
      ['ようこそ', 300],
      ['ДОБРО ПОЖАЛОВАТЬ', 300],
      ['خوش آمدید', 300],
      ['欢迎', 300],
      ['स्वागत है', 300],
      ['WELCOME', 1000],
    ]
  );
  assert.equal(WELCOME_SEQUENCE[3].dir, 'rtl');
  assert.equal(getTotalWelcomeDurationMs(), 3000);
});

test('getBeatAtElapsedMs maps timestamps to exact greeting steps', () => {
  assert.equal(getBeatAtElapsedMs(0).beat.text, 'WELCOME');
  assert.equal(getBeatAtElapsedMs(499).beat.id, 'en-open');
  assert.equal(getBeatAtElapsedMs(500).beat.text, 'ようこそ');
  assert.equal(getBeatAtElapsedMs(800).beat.text, 'ДОБРО ПОЖАЛОВАТЬ');
  assert.equal(getBeatAtElapsedMs(1100).beat.text, 'خوش آمدید');
  assert.equal(getBeatAtElapsedMs(1400).beat.text, '欢迎');
  assert.equal(getBeatAtElapsedMs(1700).beat.text, 'स्वागत है');
  assert.equal(getBeatAtElapsedMs(2000).beat.id, 'en-final');
  assert.equal(getBeatAtElapsedMs(2999).completed, false);
  assert.equal(getBeatAtElapsedMs(3000).completed, true);
});

test('shouldTriggerScrollBackToIntro requires resting at top and intentional upward scroll', () => {
  assert.equal(
    shouldTriggerScrollBackToIntro({
      scrollY: 12,
      accumulatedUpDelta: 100,
      msSinceLastNonZeroScroll: 600,
    }),
    false
  );
  assert.equal(
    shouldTriggerScrollBackToIntro({
      scrollY: 0,
      accumulatedUpDelta: 100,
      msSinceLastNonZeroScroll: 120,
    }),
    false
  );
  assert.equal(
    shouldTriggerScrollBackToIntro({
      scrollY: 0,
      accumulatedUpDelta: 30,
      msSinceLastNonZeroScroll: 500,
    }),
    false
  );
  assert.equal(
    shouldTriggerScrollBackToIntro({
      scrollY: 0,
      accumulatedUpDelta: 80,
      msSinceLastNonZeroScroll: 400,
    }),
    true
  );
});
