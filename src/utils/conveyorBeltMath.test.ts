import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBeltDashOffset,
  computeBeltSlats,
  computePlatePose,
  computeStadiumPerimeter,
  getDishRingTheme,
  sampleStadiumPoint,
  wrapUnit,
} from './conveyorBeltMath';

test('wrapUnit normalizes positive and negative orbital phases into [0, 1)', () => {
  assert.equal(wrapUnit(0), 0);
  assert.ok(Math.abs(wrapUnit(1.25) - 0.25) < 1e-9);
  assert.ok(Math.abs(wrapUnit(-0.25) - 0.75) < 1e-9);
});

test('sampleStadiumPoint forms a continuous closed loop across straightaways and curves', () => {
  const start = sampleStadiumPoint(0, 420, 120);
  const end = sampleStadiumPoint(1, 420, 120);
  assert.ok(Math.abs(start.x - end.x) < 1e-6);
  assert.ok(Math.abs(start.y - end.y) < 1e-6);

  const midBottom = sampleStadiumPoint(0.5, 420, 120);
  assert.ok(midBottom.y > 0, 'Halfway around the loop should lie on the front/bottom straightaway');
  assert.ok(start.y < 0, 'Start of loop should lie on the back/top straightaway');
});

test('computePlatePose places 4 dishes distinctly with larger depth scale at the front', () => {
  const poses = [0, 1, 2, 3].map((i) => computePlatePose(i, 4, 0));

  // Index 0 is top-left (-halfL, -R), Index 2 is bottom-right (+halfL, +R)
  assert.ok(poses[2].scale > poses[0].scale, 'Front plate must appear larger than back plate');
  assert.ok(poses[2].zIndex > poses[0].zIndex, 'Front plate must stack above back plate');
  assert.equal(poses[2].isFront, true);
  assert.equal(poses[0].isFront, false);

  for (const pose of poses) {
    assert.ok(pose.xPercent > 5 && pose.xPercent < 95);
    assert.ok(pose.yPercent > 5 && pose.yPercent < 95);
  }
});

test('computeBeltSlats creates requested count of curved slat paths', () => {
  const slats = computeBeltSlats(32, 0.15);
  assert.equal(slats.length, 32);
  for (const s of slats) {
    assert.ok(Number.isFinite(s.x1) && Number.isFinite(s.y1));
    assert.ok(Number.isFinite(s.cx) && Number.isFinite(s.cy));
    assert.ok(Number.isFinite(s.x2) && Number.isFinite(s.y2));
  }
});

test('computeStadiumPerimeter and computeBeltDashOffset wrap continuously around the belt', () => {
  const perim = computeStadiumPerimeter(420, 121);
  assert.ok(perim > 1590 && perim < 1610);
  assert.equal(computeBeltDashOffset(0, perim), -0);
  assert.ok(Math.abs(computeBeltDashOffset(0.5, perim) + perim / 2) < 1e-6);
  assert.ok(Math.abs(computeBeltDashOffset(1, perim)) < 1e-6);
});

test('getDishRingTheme maps each curated Mughlai dish to its distinct signature rim color', () => {
  const names = ['Chicken Biryani', 'Chicken Korma', 'Chicken Tikka', 'Chicken Changezi'];
  const colors = new Set(names.map((n) => getDishRingTheme(n).ring));
  assert.equal(colors.size, 4);
});
