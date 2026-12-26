import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTrace, traceEnd, poseAt } from '../src/chapter-study.js';
import { studies } from '../src/study-pages.mjs';

const asset = (name) => readFileSync('docs/assets/' + name);
const near = (a, b, tolerance) =>
  assert.ok(Math.abs(a - b) < tolerance, a + ' differs from ' + b);

test('The vibration plot uses the simulated cabinet acceleration and the film clock', () => {
  const rows = readTrace(asset('spin-cycle.csv').toString());
  assert.equal(rows.length, 1249);
  assert.equal(traceEnd(rows, 44), -1);
  assert.equal(traceEnd(rows, 180), -1);
  assert.equal(rows[traceEnd(rows, 66)][0], 0);
  assert.equal(rows[traceEnd(rows, 66)][1], 120);
  assert.equal(rows[traceEnd(rows, 131)][1], 240);
  for (let j = 1; j < rows.length - 1; j++) {
    const before = rows[j - 1], current = rows[j], after = rows[j + 1];
    near(current[0] - before[0], 1 / 240, 1e-7);
    // Finite difference on the saved, rounded position samples. The renderer
    // samples at 1920 Hz for differentiation before exporting every eighth value.
    const g = ((after[3] - 2 * current[3] + before[3]) * 240 ** 2) / 9806.65;
    near(g, current[6], 0.001);
    assert.ok(current[1] >= before[1] && current[1] <= 240);
  }
  const end = traceEnd(rows, 160);
  const trace = rows.slice(end - 360, end + 1);
  const peaks = trace.filter((r, i) => r[6] > trace[i - 1]?.[6] && r[6] > trace[i + 1]?.[6]);
  assert.equal(peaks.length, 6);
});

test('Echoes have consistent ranges and the knee angle follows the reference motion', () => {
  const data = JSON.parse(asset('radar-motion.json'));
  assert.equal(data.fps, 24);
  near(Math.hypot(...[0, 1].map((i) => data.origin[i] - data.stand[i])), 4, 1e-6);
  assert.equal(data.frames.length, 81);
  assert.equal(poseAt(data, 95), undefined);
  assert.equal(poseAt(data, 177), undefined);
  assert.ok(poseAt(data, 96).knee_deg > 168);
  assert.ok(poseAt(data, 142).knee_deg < 82);
  assert.ok(poseAt(data, 176).knee_deg > 168);
  for (let frame = 96; frame <= 176; frame++) {
    const row = poseAt(data, frame);
    assert.equal(row.frame, 577 + frame);
    const p = row.joints;
    for (const [a, b] of data.bones) assert.ok(p[a] && p[b]);
    const thigh = p.hip_r.map((v, j) => v - p.knee_r[j]);
    const shank = p.ankle_r.map((v, j) => v - p.knee_r[j]);
    const dot = thigh.reduce((sum, v, j) => sum + v * shank[j], 0);
    const knee = Math.acos(dot / Math.hypot(...thigh) / Math.hypot(...shank)) * 180 / Math.PI;
    near(knee, row.knee_deg, 0.01);
    assert.ok(row.detections.length > 20);
    for (const echo of row.detections)
      near(Math.hypot(...data.origin.map((v, i) => v - echo[i])), echo[3], 0.00015);
  }
});

test('Three lesson players link to the matching chapters and seekable eight-second media', () => {
  for (const [module, study] of Object.entries(studies)) {
    const html = readFileSync('docs/2027/' + module + '.html', 'utf8');
    assert.ok(html.includes('href="#' + study.id + '"'));
    assert.ok(html.includes('id="' + study.id + '"'));
    assert.ok(html.includes('preview.html?view=cinema&amp;module=' + module));
    assert.ok(html.includes('data-poster-frame="' + study.cues[2][1] + '"'));
    for (const [, frame] of study.cues) assert.ok(html.includes('data-frame="' + frame + '"'));
    if (study.download) assert.ok(html.includes('download="' + study.download + '"'));
    const clip = asset(study.file + '-2027.mp4');
    const moov = clip.indexOf('moov'), mdat = clip.indexOf('mdat');
    assert.ok(moov > 0 && mdat > moov);
    const header = clip.subarray(moov, mdat);
    for (const tag of ['avc1', 'mp4a', 'soun', 'vide']) assert.ok(header.includes(tag));
    const offset = header.indexOf('mvhd') + 4;
    assert.equal(header[offset], 0);
    near(header.readUInt32BE(offset + 16) / header.readUInt32BE(offset + 12), 8, 1 / 24);
    assert.equal(asset(study.file + '-2027.webp').toString('ascii', 8, 12), 'WEBP');
  }
});
