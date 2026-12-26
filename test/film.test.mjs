import assert from 'node:assert/strict';
import test from 'node:test';
import { program, identity } from '../src/film-clock.js';
import { pages } from '../src/templates.mjs';
import { catalog } from '../src/module-pages.mjs';
import { getSections } from '../terms/2027/content.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const read = (file) => readFileSync(file, 'utf8');
const term = JSON.parse(read('terms/2027/term.json'));
const modules = JSON.parse(read('terms/2027/modules.json'));
const preview = read('docs/2027/preview.html');

test('The separate opening includes seven navigable questions, an audible film and a 3D option', () => {
  const home = read('docs/2027/index.html');
  assert.equal(home.includes('<video '), term.openingOnHome);
  assert.ok(home.includes(term.openingOnHome ? 'assets/film.js' : 'assets/viewer.js'));
  assert.match(preview, /<meta name="robots" content="noindex">/);
  assert.match(preview, /<video playsinline loop/);
  assert.match(preview, /aria-label="Background music"[^>]*aria-pressed="true"/);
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

test('The checked-in film supports streaming, with a video and music track over nine eight-second chapters', () => {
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
  assert.ok(Math.abs(duration / units - (modules.length + 2) * 8) < 1 / 60);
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
      /"\.\.\/assets\/([\w.-]+\.(?:json|js|css|mp4|vtt|ply|webp|csv))([^"]*)"/g,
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
  assert.ok(model.includes('href="preview.html?view=cinema"'));
  assert.match(model, /Watch film, 1:12/);
  assert.match(film, /assets\/film\.js/);
  assert.match(film, /Watch film, 1:12/);
  assert.doesNotMatch(film, /noindex|Opening preview/);
  const timetable = (html) => html.match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.equal(timetable(film), timetable(model));
});

test('Seven instruments and a neural network bookend a 72-second film', () => {
  const clock = program(modules.map((m) => m.id));
  assert.equal(clock.duration, 72);
  assert.equal(clock.cue(null), 0);
  assert.equal(clock.cue('unknown'), 0);
  assert.equal(clock.cue('opening'), 0);
  assert.deepEqual(clock.position(0), { chapter: 0, module: null, fraction: 0, part: 'opening' });
  assert.equal(clock.cue('closing'), 8);
  assert.equal(clock.at(8), 64);
  assert.equal(clock.position(64).part, 'closing');
  assert.equal(clock.position(72).fraction, 1);
  assert.equal(clock.position(72).module, null);
  assert.equal(clock.at(9), 0);
  assert.equal(clock.wrap(-1), 8);
  for (const [idx, mod] of modules.entries()) {
    const chapter = idx + 1;
    assert.equal(clock.cue(mod.id), chapter);
    for (const play of [true, false]) {
      const scene = clock.position(clock.at(chapter, play));
      assert.equal(scene.module, idx);
      assert.equal(scene.part, 'scene');
    }
    assert.equal(clock.position(8 * chapter - 1 / 60).chapter, chapter - 1);
    assert.equal(clock.position(8 * chapter).module, idx);
  }
});

test('The course name, term, hand gesture and music restart appear in the player', () => {
  assert.equal(modules[0].question, 'Can sound sense your hand gesture in the air?');
  assert.ok(preview.includes('Ambient <span>Intelligence</span>'));
  assert.ok(preview.includes('Play from start with sound'));
  assert.ok(preview.replace(/<[^>]+>/g, '').includes(term.title));
  assert.ok(preview.includes('<strong hidden>Ambient <span>Intelligence</span>'));
  assert.ok(preview.includes(term.code + ' · Winter ' + term.year));
  assert.doesNotMatch(preview, /One home[,.] Seven senses|Can sound turn a page/i);
});


test('Only the closing shot introduces Ambient Intelligence and the loop returns to the course', () => {
  for (const f of [0, 0.11, 0.5, 0.8, 0.95, 1]) {
    assert.deepEqual(identity('opening', f), { signoff: false, opacity: 1 });
    assert.equal(identity('scene', f).signoff, false);
  }
  assert.deepEqual(identity('closing', 0.58), { signoff: true, opacity: 1 });
  assert.deepEqual(identity('closing', 1), identity('opening', 0));
  assert.ok(identity('closing', 7.06 / 8).opacity < 0.01);
});

test('Root, term and film links share the first frame with an absolute, versioned URL', () => {
  if (!term.shareImage) return;
  const bytes = readFileSync('docs/assets/' + term.shareImage);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
  const address = new URL('../assets/' + term.shareImage + '?v=' + hash, term.url);
  const rootIsCurrent = !readdirSync('terms').some((year) => Number(year) > term.year);
  const pages = ['2027/index.html', '2027/preview.html'];
  if (rootIsCurrent) pages.push('index.html');
  for (const path of pages) {
    const page = read('docs/' + path);
    assert.ok(page.includes('property="og:image" content="' + address.href + '"'));
    assert.ok(page.includes('property="og:description" content="' + modules[0].question));
    assert.ok(page.includes('name="twitter:card" content="summary_large_image"'));
    assert.ok(page.includes('property="og:title" content="' + term.code + ' · ' + term.title + '"'));
  }
});
