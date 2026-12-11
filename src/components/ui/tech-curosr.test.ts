import test from 'node:test';
import assert from 'node:assert/strict';
import { DISH_CURSOR_ICONS } from './tech-curosr';
import {
  createInitialCursorSpawnState,
  resolveTouchScrollSpawnPoint,
  shouldSpawnAtPoint,
} from './cursorMath';

test('DISH_CURSOR_ICONS contains only cute hotel and dish SVGs (no tech icons)', () => {
  assert.equal(DISH_CURSOR_ICONS.length, 6);

  const bannedTechNames = ['JavaScript', 'TypeScript', 'React', 'Next.js', 'HTML', 'CSS'];
  for (const icon of DISH_CURSOR_ICONS) {
    assert.ok(!bannedTechNames.includes(icon.name), `Unexpected tech icon: ${icon.name}`);
    assert.ok(icon.src.startsWith('data:image/svg+xml;utf8,'), `${icon.name} must use inline SVG data URI`);
    const decoded = decodeURIComponent(icon.src.replace('data:image/svg+xml;utf8,', ''));
    assert.ok(decoded.startsWith('<svg') && decoded.endsWith('</svg>'), `${icon.name} SVG must be well-formed`);
  }
});

test('shouldSpawnAtPoint throttles stationary hover and spawns along pointer/finger path', () => {
  const state = createInitialCursorSpawnState(0);
  assert.equal(shouldSpawnAtPoint(state, 100, 120, 1000, 20, 60), true);
  assert.equal(shouldSpawnAtPoint(state, 105, 122, 1020, 20, 60), false);
  assert.equal(shouldSpawnAtPoint(state, 140, 160, 1030, 20, 60), true);
});

test('resolveTouchScrollSpawnPoint spawns at finger location during touch scroll and coarse-pointer scroll', () => {
  const state = createInitialCursorSpawnState(0);
  state.lastTouchX = 210;
  state.lastTouchY = 540;
  state.lastTouchAt = 1000;

  // Tiny scroll below threshold does not spawn
  assert.equal(resolveTouchScrollSpawnPoint(state, 10, 1100, 390, 844, true), null);

  // Finger scroll spawns anchored at last touch point
  const spawn = resolveTouchScrollSpawnPoint(state, 65, 1120, 390, 844, true);
  assert.deepEqual(spawn, { x: 210, y: 540 });

  // Coarse pointer momentum scroll without prior touch falls back to lower thumb zone
  const mobileNoTouch = createInitialCursorSpawnState(0);
  const fallbackSpawn = resolveTouchScrollSpawnPoint(mobileNoTouch, 80, 1200, 390, 844, true);
  assert.deepEqual(fallbackSpawn, { x: 195, y: 574 });

  // Desktop mouse wheel without recent touch does not spam scroll particles
  const desktopState = createInitialCursorSpawnState(0);
  assert.equal(resolveTouchScrollSpawnPoint(desktopState, 120, 1200, 1440, 900, false), null);
});
