import assert from 'node:assert/strict';
import test from 'node:test';
import { pages } from '../src/templates.mjs';
import { catalog } from '../src/module-pages.mjs';
import { getSections } from '../terms/2027/content.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (file) => readFileSync(file, 'utf8');
const term = JSON.parse(read('terms/2027/term.json'));
const modules = JSON.parse(read('terms/2027/modules.json'));
const preview = read('docs/2027/preview.html');

test('The separate opening includes seven navigable questions, a muted film and a 3D option', () => {
  const home = read('docs/2027/index.html');
  assert.equal(home.includes('<video '), term.openingOnHome);
  assert.ok(home.includes(term.openingOnHome ? 'assets/film.js' : 'assets/viewer.js'));
  assert.match(preview, /<meta name="robots" content="noindex">/);
  assert.match(preview, /<video muted playsinline loop/);
  assert.match(preview, /aria-label="Background music"[^>]*aria-pressed="false"/);
  assert.match(preview, /aria-label="Expand film"/);
  assert.match(preview, /preview\.html\?view=3d/);
  const slides = [...preview.matchAll(/data-module="([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(
    slides,
    modules.map((x) => x.id),
  );
  for (const m of modules) {
    assert.ok(preview.includes('href="' + m.id + '.html">' + m.question));
    for (const key of ['action', 'result', 'receiver', 'source'])
      assert.ok(preview.includes(m[key]));
  }
});

test('The checked-in film supports streaming, with a video and music track over seven eight-second chapters', () => {
  if (!term.opening) return assert.match(preview, /data-film=""/);
  const basename = 'assets/' + term.opening;
  const video = new URL(preview.match(/data-film="([^"]+)"/)[1], 'https://example.org/course/2027/');
  assert.equal(video.pathname, '/course/' + basename + '.mp4');
  const poster = readFileSync('docs/' + basename + '.webp');
  assert.equal(poster.toString('ascii', 8, 12), 'WEBP');
  const clip = readFileSync('docs/' + basename + '.mp4');
  assert.equal(clip.toString('ascii', 4, 8), 'ftyp');
  const moov = clip.indexOf('moov'),
    mdat = clip.indexOf('mdat');
  assert.ok(moov > 0 && moov < mdat, 'Metadata needs to precede video data for fast playback');
  const meta = clip.subarray(moov, mdat);
  for (const type of ['avc1', 'mp4a', 'vide', 'soun'])
    assert.ok(meta.includes(type), 'Missing ' + type);
  const header = meta.indexOf('mvhd') + 4;
  assert.ok(header >= 4);
  const offset = header + (meta[header] === 1 ? 20 : 12);
  const units = meta.readUInt32BE(offset);
  const duration =
    meta[header] === 1 ? Number(meta.readBigUInt64BE(offset + 4)) : meta.readUInt32BE(offset + 4);
  assert.ok(Math.abs(duration / units - modules.length * 8) < 1 / 24);
});

test('Published HTML, module imports and film assets use the revision of the file they load', () => {
  const checked = new Set();
  function verify(name, query) {
    const bytes = readFileSync('docs/assets/' + name);
    const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
    assert.equal(query, '?v=' + digest, name + ' must load its current version');
    if (checked.has(name)) return;
    checked.add(name);
    if (name.endsWith('.js')) {
      for (const [, child, suffix] of bytes.toString().matchAll(
        /["']\.\/([\w.-]+\.(?:js|ply))([^"']*)["']/g,
      ))
        verify(child, suffix);
    }
  }
  for (const file of readdirSync('docs/2027').filter((name) => name.endsWith('.html'))) {
    for (const [, name, query] of read('docs/2027/' + file).matchAll(
      /"\.\.\/assets\/([\w.-]+\.(?:json|js|css|mp4|ply|webp|csv))([^"]*)"/g,
    ))
      verify(name, query);
  }
  for (const asset of [
    'viewer.js', 'shared-chunk.js', 'carousel.js', 'apartment.ply', 'optical.webp',
    'radar-motion.json', 'spin-cycle.csv', 'spin-2027.mp4', 'pose-2027.mp4', 'keys-2027.mp4',
  ])
    assert.ok(checked.has(asset), 'Missing ' + asset);
  if (term.opening) assert.ok(checked.has(term.opening + '.mp4'));
});

test('Interactive props have local geometry, correct GLB sizes and visible credits', () => {
  const dir = 'docs/assets/models/';
  const credits = read('docs/assets/credits.txt');
  const scripts = read('src/scenes.js') + read('src/models.js') + read('src/parts.js');
  const names = readdirSync(dir).filter((p) => p.endsWith('.glb'));
  assert.ok(names.length);
  for (const filename of names) {
    const name = filename.slice(0, -4);
    const model = readFileSync(dir + filename);
    assert.equal(model.toString('ascii', 0, 4), 'glTF');
    assert.equal(model.readUInt32LE(4), 2);
    assert.equal(model.readUInt32LE(8), model.length);
    assert.ok(credits.includes('[' + name + ']'), name + ' attribution');
    assert.ok(scripts.includes(name), name + ' not used on site');
  }
  assert.ok(preview.includes('href="../assets/credits.txt"'));
});

test('Changing the opening setting preserves the published timetable and indexability', () => {
  const schedule = JSON.parse(read('terms/2027/schedule.json'));
  const readings = JSON.parse(read('terms/2027/readings.json'));
  const units = catalog(modules, schedule);
  const make = (openingOnHome) => {
    const variant = { ...term, openingOnHome };
    return pages(variant, [2027], schedule, readings, getSections(variant, units), units).index;
  };
  const model = make(false);
  const film = make(true);
  assert.match(model, /assets\/viewer\.js/);
  assert.match(film, /assets\/film\.js/);
  assert.doesNotMatch(film, /noindex|Opening preview/);
  const timetable = (html) => html.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.equal(timetable(film), timetable(model));
});
