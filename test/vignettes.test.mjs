import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from 'three';
import { spin } from '../src/laundry.js';
import { squat } from '../src/radar-pose.js';
import { makeScene } from '../src/scenes.js';
import { timeline, timing } from '../src/motion.js';

// Run the production rigs and camera clock without a browser. Only the
// 2D canvas used for labels and contact shadows is replaced.
const labels = new Set();
const nop = () => {};
test.before(() => {
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return {
        getContext: () => ({
          beginPath: nop,
          moveTo: nop,
          lineTo: nop,
          stroke: nop,
          fillRect: nop,
          clearRect: nop,
          createRadialGradient: () => ({ addColorStop: nop }),
          fillText: (text) => labels.add(text),
        }),
      };
    },
  };
});
test.after(() => {
  delete globalThis.document;
});

async function load(id) {
  const scene = makeScene(id);
  await scene.ready;
  return scene;
}

function sample(scene, time) {
  const { progress, action } = timeline(time);
  scene.pose(time, progress, action);
  scene.root.updateMatrixWorld(true);
  return action;
}

function close(a, b, tolerance = 1e-6) {
  assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b);
}

test('The turn rate, tag motion and last accelerometer sample describe the same spin', async () => {
  const scene = await load('mechanical');
  const drum = scene.root.getObjectByName('Eccentric drum');
  const sensor = scene.root.getObjectByName('Accelerometer');
  const signal = scene.root.getObjectByName('Lateral acceleration').geometry.attributes.position;
  const dx = 1e-5;
  let peak = 0,
    previous = 2;
  for (let i = 0; i < 190; i++) {
    const time = timing.action + i / 40;
    sample(scene, time);
    const { hz, ax, x, angle } = spin(time);
    assert.ok(hz >= previous && hz <= 4);
    previous = hz;
    const next = spin(time + dx),
      prev = spin(time - dx);
    close(hz, (next.angle - prev.angle) / (4 * Math.PI * dx));
    close(ax, (next.x - 2 * x + prev.x) / dx ** 2, 1e-4);
    peak = Math.max(peak, Math.abs(ax) / 9.80665);
    close(drum.rotation.z, -angle);
    close(sensor.position.clone().applyMatrix4(sensor.parent.matrix).x, -0.08 + x);
    close(sensor.getWorldPosition(new Vector3()).distanceTo(scene.anchor), 0);
    const tip = (signal.getY(signal.count - 2) + signal.getY(signal.count - 1)) / 2;
    close(tip, -0.055 + (0.22 * ax) / 9.80665);
  }
  assert.ok(peak > 0.44 && peak < 0.5);
  for (const label of ['120', '240', 'rpm', '±0.5 g']) assert.ok(labels.has(label));
});

test('The 4 m radar target bends with planted feet and the overlay tracks every articulation', async () => {
  const scene = await load('radio');
  const array = scene.root.getObjectByName('mmWave array');
  const actor = scene.root.getObjectByName('Participant');
  const markers = scene.root.getObjectByName('Tracked joints');
  const matrix = new Matrix4(),
    marker = new Vector3();
  close(actor.position.x - array.position.x, 4);
  assert.ok(labels.has('4 m'));
  const standing = squat(0);
  for (let i = 0; i <= 100; i++) {
    const action = sample(scene, timing.action + (i * (timing.handoff - timing.action)) / 100);
    const { pelvis, neck, sides } = squat(action);
    const joints = [neck, pelvis];
    for (const [j, { ankle, knee, hip, shoulder, elbow, wrist }] of sides.entries()) {
      close(ankle.distanceTo(standing.sides[j].ankle), 0);
      close(ankle.distanceTo(knee), 0.432);
      close(knee.distanceTo(hip), 0.448);
      close(shoulder.distanceTo(elbow), 0.28);
      close(elbow.distanceTo(wrist), 0.25);
      joints.push(hip, knee, ankle, shoulder, elbow, wrist);
    }
    if (i === 0) assert.equal(markers.visible, false);
    if (i >= 32) assert.equal(markers.visible, true);
    if (i === 50) assert.ok(pelvis.y < standing.pelvis.y - 0.45);
    if (i === 100) close(pelvis.distanceTo(standing.pelvis), 0);
    assert.equal(markers.count, joints.length);
    joints.forEach((joint, j) => {
      markers.getMatrixAt(j, matrix);
      close(marker.setFromMatrixPosition(matrix).distanceTo(joint), 0);
    });
  }
});

test('The eyewear searches first, then keeps the entire key set inside a moving screen-space lock', async () => {
  const scene = await load('multimodal');
  const keys = scene.root.getObjectByName('Key cluster');
  const badge = scene.root.getObjectByName('Keys found');
  const sweep = scene.root.getObjectByName('Search sweep');
  const frame = scene.root.getObjectByName('Tracked key bounds');
  const corners = frame.children.filter((node) => node.name === 'AR corner');
  assert.equal(corners.length, 4);
  const early = timing.action + 0.72;
  sample(scene, early);
  assert.ok(sweep.visible && !badge.visible);
  const initial = frame.position.clone();
  for (const time of [7.5, 8, 8.5, 9, 9.4]) {
    sample(scene, time);
    assert.ok(!sweep.visible && badge.visible);
    const range = new Box3().setFromPoints(corners.map((o) => o.getWorldPosition(new Vector3())));
    const target = new Box3().setFromObject(keys, true);
    for (const axis of ['x', 'y']) {
      assert.ok(range.min[axis] < target.min[axis]);
      assert.ok(range.max[axis] > target.max[axis]);
    }
  }
  assert.ok(labels.has('KEYS') && frame.position.x > initial.x + 0.14);
  sample(scene, early);
  assert.ok(sweep.visible && !badge.visible);
  close(frame.position.distanceTo(initial), 0);
});

for (const id of ['mechanical', 'radio', 'multimodal'])
  test(id + ' action stays inside its orthographic framing', async () => {
    const scene = await load(id);
    const bounds = new Box3();
    for (const time of [4.3, 4.84, 5.5, 6.8, 7.9, 8.9, 9.5]) {
      sample(scene, time);
      scene.root.traverseVisible((node) => {
        // The outside edges of the shadow textures are fully transparent.
        if (!node.geometry || node.renderOrder === -5) return;
        if (node.isInstancedMesh) {
          node.computeBoundingBox();
          bounds.copy(node.boundingBox).applyMatrix4(node.matrixWorld);
        } else bounds.setFromObject(node, true);
        assert.ok(Math.max(-bounds.min.x, bounds.max.x) * 2 < scene.width, node.name);
        assert.ok(Math.max(-bounds.min.y, bounds.max.y) * 2 < scene.height, node.name);
      });
    }
  });
