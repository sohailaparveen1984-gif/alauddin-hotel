import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTO_BALLET_CYCLE_MS,
  AUTO_BALLET_TIMING,
  BIRYANI_INGREDIENTS,
  clamp01,
  computeAutoBalletProgress,
  computeCurvedTrajectory,
  computeMasterpieceReveal,
  computeProBalletState,
  getBalletPhase,
  getIngredientProgress,
} from './balletMath';

test('BIRYANI_INGREDIENTS contains all key Chicken Dum Biryani components', () => {
  const labels = BIRYANI_INGREDIENTS.map((i) => i.label.toLowerCase());
  assert.equal(labels.some((l) => l.includes('basmati')), true);
  assert.equal(labels.some((l) => l.includes('chicken')), true);
  assert.equal(labels.some((l) => l.includes('fried onions') || l.includes('birista')), true);
  assert.equal(labels.some((l) => l.includes('saffron')), true);
  assert.equal(labels.some((l) => l.includes('mint')), true);
  assert.equal(labels.some((l) => l.includes('coriander')), true);
  assert.equal(labels.some((l) => l.includes('chillies')), true);
  assert.equal(labels.some((l) => l.includes('whole spices')), true);
  assert.equal(labels.some((l) => l.includes('lime')), true);
  assert.equal(labels.some((l) => l.includes('ghee')), true);
});

test('getBalletPhase transitions cleanly across progress', () => {
  assert.equal(getBalletPhase(0), 'ballet');
  assert.equal(getBalletPhase(0.15), 'ballet');
  assert.equal(getBalletPhase(0.45), 'assembly');
  assert.equal(getBalletPhase(0.85), 'masterpiece');
});

test('getIngredientProgress and computeMasterpieceReveal stay bounded [0..1]', () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(1.5), 1);
  assert.equal(getIngredientProgress(0, 0.2, 0.7), 0);
  assert.equal(getIngredientProgress(1, 0.2, 0.7), 1);

  const early = computeMasterpieceReveal(0.2);
  assert.equal(early.opacity, 0);
  assert.equal(early.textOpacity, 0);

  const final = computeMasterpieceReveal(1);
  assert.equal(final.opacity, 1);
  assert.equal(final.scale, 1);
  assert.equal(final.textOpacity, 1);
});

test('computeProBalletState advances immediately without stalling and reverses swirl direction on bloom', () => {
  const atStart = computeProBalletState(0);
  assert.equal(atStart.progress, 0);
  assert.equal(atStart.swirlDirection, 1);

  // Immediately begins gliding during lead-in (never frozen)
  const earlyMotion = computeProBalletState(100);
  assert.ok(earlyMotion.progress > 0 && earlyMotion.progress < 0.05);

  const midAssemble = computeProBalletState(
    AUTO_BALLET_TIMING.balletCrestMs + AUTO_BALLET_TIMING.assembleMs * 0.5
  );
  assert.ok(midAssemble.progress > 0.45 && midAssemble.progress < 0.56);
  assert.equal(midAssemble.swirlDirection, 1);

  const atMasterpiece = computeProBalletState(
    AUTO_BALLET_TIMING.balletCrestMs + AUTO_BALLET_TIMING.assembleMs + 200
  );
  assert.equal(atMasterpiece.progress, 1);

  const midBloom = computeProBalletState(
    AUTO_BALLET_TIMING.balletCrestMs +
      AUTO_BALLET_TIMING.assembleMs +
      AUTO_BALLET_TIMING.masterpieceHoldMs +
      AUTO_BALLET_TIMING.bloomBackMs * 0.5
  );
  assert.ok(midBloom.progress > 0.45 && midBloom.progress < 0.56);
  assert.equal(midBloom.swirlDirection, -1);

  assert.equal(computeAutoBalletProgress(AUTO_BALLET_CYCLE_MS), 0);
});

test('computeCurvedTrajectory creates genuine curved arcs instead of straight lines', () => {
  const start = computeCurvedTrajectory(200, -100, 0, 0, 0, 1);
  assert.equal(start.x, 200);
  assert.equal(start.y, -100);

  const end = computeCurvedTrajectory(200, -100, 0, 0, 1, 1);
  assert.equal(end.x, 0);
  assert.equal(end.y, 0);

  const assembleMid = computeCurvedTrajectory(200, -100, 0, 0, 0.5, 1);
  const bloomMid = computeCurvedTrajectory(200, -100, 0, 0, 0.5, -1);
  // Midpoint differs from straight line (100, -50) and opposite swirls curve on opposite sides
  assert.notEqual(Math.round(assembleMid.x), 100);
  assert.notEqual(Math.round(assembleMid.y), -50);
  assert.notEqual(Math.round(assembleMid.x), Math.round(bloomMid.x));
});
