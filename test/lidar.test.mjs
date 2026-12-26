import { readFileSync, existsSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { countAt, parseScan, robotPose, heightBand } from '../src/lidar.js';

const bytes = readFileSync('docs/assets/apartment.ply');
const file = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
const { xyz, rgb, times, count } = parseScan(file);

test('The returning beams span the furnished apartment and follow the moving LiDAR head', () => {
  assert.equal(count, 84450);
  assert.equal(times[0], 0);
  assert.equal(times.at(-1), 4167);
  const lo = [Infinity, Infinity, Infinity],
    hi = lo.map((x) => -x);
  let deviation = 0;
  for (let j = 0; j < count; j++) {
    const p = 3 * j;
    const pose = robotPose(times[j] / 4167);
    const east = xyz[p] - pose.x + 0.031 * Math.cos(pose.heading);
    const north = -xyz[p + 2] + pose.z + 0.031 * Math.sin(pose.heading);
    const delta = Math.atan2(north, east) - pose.bearing;
    deviation = Math.max(deviation, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))));
    for (let k = 0; k < 3; k++) {
      const coordinate = xyz[p + k];
      lo[k] = Math.min(lo[k], coordinate);
      hi[k] = Math.max(hi[k], coordinate);
      assert.ok(rgb[p + k] >= 0 && rgb[p + k] <= 1);
    }
  }
  // The PLY stores rounded milliseconds. Allow less than half a degree for rounding.
  assert.ok(deviation < 0.008, 'A return disagrees with its beam direction');
  assert.ok(lo[0] < -3.6 && hi[0] > 3.7 && lo[2] < -2.7 && hi[2] > 2.7);
  assert.ok(lo[1] >= -0.003 && lo[1] < 0.001 && hi[1] > 2.6 && hi[1] < 2.7);
});

test('Scan scrubbing reveals returns in order and the low slice excludes the writing surface', () => {
  assert.equal(countAt(times, 0), 0);
  assert.equal(countAt(times, 0.25), 38519);
  assert.equal(countAt(times, 0.5), 58485);
  assert.equal(countAt(times, 1), count);
  const base = heightBand(xyz, 0.115),
    desk = heightBand(xyz, 0.715);
  assert.equal(base.totals[count], 2578);
  assert.equal(desk.totals[count], 2913);
  const legs = new Set();
  let surface = 0;
  for (let j = 0; j < count; j++) {
    const x = xyz[3 * j],
      z = xyz[3 * j + 2];
    if (x < 0.408 || x > 1.94 || z < 1.45 || z > 2.19) continue;
    if (base.totals[j + 1] > base.totals[j] && Math.abs(x - 1.17) > 0.54)
      legs.add((x > 1.17 ? 2 : 0) + (z > 1.82 ? 1 : 0));
    if (desk.totals[j + 1] > desk.totals[j] && Math.abs(x - 1.17) < 0.48) surface++;
  }
  assert.equal(legs.size, 4);
  assert.ok(surface > 30);
  assert.throws(() => parseScan(file.slice(0, -1)), /Invalid LiDAR point file/);
});

test('Optical module, film captions and lecture 10 describe the new LiDAR example', () => {
  const html = readFileSync('docs/2027/optical.html', 'utf8');
  const preview = readFileSync('docs/2027/preview.html', 'utf8');
  for (const page of [html, preview]) {
    assert.match(page, /Can a vacuum map your home in 3D\?/);
    assert.match(page, /LiDAR times each laser echo/);
    assert.doesNotMatch(page, /phone see in the dark|maps a face in 3D|recognizes its owner/);
  }
  for (const label of [
    'Slice height',
    'Scan time',
    'Full 3D',
    'Zoom in',
    'Reset view',
    'apartment.ply',
    'lidar-2027.mp4',
    'id="lidar"',
  ])
    assert.ok(html.includes(label), label);
  assert.match(html, /Can a robot vacuum tell if it will fit under a chair\?/);
  for (const name of ['B05', 'P02'])
    assert.equal(existsSync('docs/assets/models/' + name + '.glb'), false);
  const study = readFileSync('docs/assets/lidar-2027.mp4');
  const moov = study.indexOf('moov'),
    mdat = study.indexOf('mdat');
  assert.ok(moov > 0 && moov < mdat);
  const metadata = study.subarray(moov, mdat);
  assert.ok(metadata.includes('avc1') && metadata.includes('mp4a'));
  const mvhd = metadata.indexOf('mvhd') + 4;
  const off = mvhd + (metadata[mvhd] === 1 ? 20 : 12);
  assert.equal(metadata.readUInt32BE(off + 4) / metadata.readUInt32BE(off), 16);
});
