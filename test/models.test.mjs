import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3 } from 'three';
import { makeModel } from '../src/models.js';
import { makeInstrument } from '../src/instrument.js';

// Only canvas paint is stubbed. All Three.js parts, projection extents and transforms are real.
const nop = () => {},
  gradient = () => ({ addColorStop: nop });
const context = {
  translate: nop,
  rotate: nop,
  beginPath: nop,
  moveTo: nop,
  lineTo: nop,
  arc: nop,
  stroke: nop,
  fill: nop,
  fillRect: nop,
  createRadialGradient: gradient,
  createLinearGradient: gradient,
};
const units = JSON.parse(readFileSync('terms/2027/modules.json', 'utf8'));
test.before(() => {
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return { getContext: () => context };
    },
  };
});
test.after(() => {
  delete globalThis.document;
});
for (const { id } of units)
  test(id + ' assembles, expands and has an independent fallback poster', () => {
    const poster = readFileSync('docs/assets/' + id + '.webp');
    assert.equal(poster.toString('ascii', 8, 12), 'WEBP');
    const model = makeModel(id);
    const box = new Box3();
    for (const [time, open] of [
      [0, 0],
      [0.7, 0.47],
      [1.5, 1],
      [3, 1],
      [5.4, 1],
      [8, 1],
    ]) {
      model.pose(
        time,
        model.yaw + 0.14 * Math.sin(0.59 * time),
        model.tilt + 0.03 * Math.sin(0.81 * time),
        open,
      );
      model.root.updateMatrixWorld();
      box.setFromObject(model.root, true);
      assert.ok(!box.isEmpty());
      const horizontal = (Math.max(-box.min.x, box.max.x) * 2) / model.width;
      const vertical = (Math.max(-box.min.y, box.max.y) * 2) / model.height;
      assert.ok(
        horizontal <= 1.01 && vertical <= 1.01,
        id + ' bounds: ' + [time, horizontal, vertical],
      );
    }
  });
test('Secondary pages retain working watch components', () => {
  for (const key of ['syllabus', 'assignments', 'readings', 'project']) {
    const { root, pose } = makeInstrument(key);
    pose(1, -0.76, 0.64, 1);
    assert.ok(!new Box3().setFromObject(root, true).isEmpty());
  }
});
