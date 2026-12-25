import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { buildCalendar } from '../src/calendar.mjs';

const data = (name) => JSON.parse(readFileSync('terms/2027/' + name + '.json', 'utf8'));
const term = data('term'),
  events = data('schedule'),
  readings = data('readings');
const lectures = events.filter((e) => e.number);
const read = (path) => readFileSync('docs/' + path, 'utf8');

test('Course pages keep readable headings and only list available terms', () => {
  const years = readdirSync('terms').filter((name) => /^\d{4}$/.test(name));
  for (const file of readdirSync('docs/2027').filter((name) => name.endsWith('.html'))) {
    const page = read('2027/' + file);
    const header = page.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)[1];
    assert.match(header, /Winter 2027/);
    assert.doesNotMatch(page, /Winter\s+2026|cse498598-010-winter26/i);
    assert.equal(header.includes('<details class="terms">'), years.length > 1);
    assert.equal((page.match(/<h1>/g) || []).length, 1);
    const heading = page
      .match(/<h1>([\s\S]*?)<\/h1>/)[1]
      .replace(/<[^>]+>/g, '')
      .trim()
      .replace(/\s+/g, ' ');
    assert.ok(heading.length, file);
    if (file === 'index.html' || file === 'preview.html')
      assert.equal(
        heading,
        'Machine Learning for Computational Sensors on Mobile, Wearable &amp; IoT',
      );
  }
});

test('Winter 2027 has exactly the regular Ann Arbor Monday and Wednesday meetings', () => {
  const days = [];
  const date = new Date('2027-01-13T12:00Z');
  for (; date.toISOString().slice(0, 10) <= '2027-04-27'; date.setUTCDate(date.getUTCDate() + 1)) {
    const d = date.toISOString().slice(0, 10);
    if (
      [1, 3].includes(date.getUTCDay()) &&
      !['2027-01-18', '2027-03-08', '2027-03-10'].includes(d)
    )
      days.push(d);
  }
  assert.equal(days.length, 27);
  assert.deepEqual(
    lectures.map((e) => e.date),
    days,
  );
  assert.deepEqual(
    lectures.map((e) => e.number),
    days.map((_, j) => j + 1),
  );
});

test('Calendar is current, has stable event IDs and preserves local times across DST', () => {
  const cal = read('2027/schedule.ics');
  assert.equal(cal, buildCalendar(term, lectures));
  assert.ok(cal.endsWith('END:VCALENDAR\r\n'));
  for (const line of cal.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
  const list = cal.replace(/\r\n /g, '').split('BEGIN:VEVENT\r\n').slice(1);
  assert.equal(list.length, 27);
  assert.equal(new Set(list.map((event) => event.match(/^UID:.+$/m)[0])).size, 27);
  for (const [j, entry] of list.entries()) {
    assert.ok(
      entry.includes('UID:mwiot-2027-lecture-' + (j + 1) + '@' + new URL(term.url).hostname),
    );
    assert.ok(entry.includes('SEQUENCE:' + term.calendarRevision + '\r\n'));
    assert.ok(entry.includes('DTSTAMP:' + term.calendarStamp + '\r\n'));
    const d = lectures[j].date.replaceAll('-', '');
    assert.ok(entry.includes('DTSTART;TZID=America/Detroit:' + d + 'T163000'));
    assert.ok(entry.includes('DTEND;TZID=America/Detroit:' + d + 'T180000'));
    assert.ok(entry.includes(term.url + '#lecture-' + (j + 1) + '\r\n'));
  }
});

test('Each of seven modules has the requested number of application-led lectures', () => {
  const modules = data('modules');
  const breakdown = {
    acoustic: 5,
    optical: 5,
    mechanical: 2,
    radio: 3,
    magnetic: 2,
    physiological: 2,
    multimodal: 3,
  };
  assert.deepEqual(
    modules.map((m) => m.id),
    Object.keys(breakdown),
  );
  const home = read('2027/index.html');
  const opening = read('2027/preview.html');
  for (const m of modules) {
    const units = lectures.filter((e) => e.module === m.id);
    assert.equal(units.length, breakdown[m.id]);
    const page = read('2027/' + m.id + '.html');
    assert.ok(opening.includes('data-key="' + m.id + '"'));
    assert.ok(opening.includes('data-module="' + m.id + '"'));
    assert.ok(home.includes('id="unit-' + m.id + '"'));
    assert.equal((page.match(/id="session-\d+"/g) || []).length, units.length);
    let index = -1;
    for (const content of [m.question, m.application, m.baseline, m.extension, m.ml]) {
      const next = page.indexOf(content);
      assert.ok(
        next > index,
        m.id + ' is missing or reordering the application, baseline or ML explanation',
      );
      index = next;
    }
    for (const unit of units) {
      assert.ok(home.includes('href="' + m.id + '.html#session-' + unit.number + '"'));
      assert.ok(unit.case.endsWith('?'));
      assert.ok(page.indexOf(unit.case) > 0 && page.indexOf(unit.case) < page.indexOf(unit.basic));
      assert.ok(page.indexOf(unit.basic) < page.indexOf(unit.ml));
    }
    for (const content of [m.inputs, m.outputs, m.distinction])
      assert.ok(content && page.includes(content));
  }
  assert.equal(lectures.filter((e) => e.module).length, 22);
  assert.equal(lectures[0].group, 'Introduction');
  assert.deepEqual(
    lectures.filter((e) => e.presentation).map((e) => e.date),
    ['2027-03-03'],
  );
  assert.deepEqual(
    lectures.filter((e) => e.group === 'Project').map((e) => e.date),
    ['2027-04-19', '2027-04-21', '2027-04-26'],
  );
});

test('Only published materials link out. Empty material fields render as TBD.', () => {
  const regular = lectures.filter((e) => e.module || e.number === 1);
  assert.deepEqual(
    Object.keys(readings).map(Number),
    regular.map((e) => e.number),
  );
  const home = read('2027/index.html'),
    library = read('2027/readings.html');
  for (const e of regular) {
    const n = e.number;
    const row = home.split('id="lecture-' + n + '"')[1].split('</li>')[0];
    const module = e.module
      ? read('2027/' + e.module + '.html')
          .split('id="session-' + n + '"')[1]
          .split('</article>')[0]
      : '';
    const shelf = library.split('id="reading-' + n + '"')[1].split('</article>')[0];
    for (const section of [row, module].filter(Boolean)) {
      assert.equal(section.includes('Slides <b>TBD</b>'), !e.slides);
      assert.equal(section.includes('Readings <b>TBD</b>'), !readings[n].length);
      if (e.slides) {
        assert.equal(new URL(e.slides).protocol, 'https:');
        assert.ok(section.includes(e.slides.replaceAll('&', '&amp;')));
      }
    }
    assert.equal(shelf.includes('Readings <b>TBD</b>'), !readings[n].length);
    for (const paper of readings[n]) {
      assert.equal(new URL(paper.url).protocol, 'https:');
      assert.ok(shelf.includes(paper.url.replaceAll('&', '&amp;')));
    }
  }
  assert.doesNotMatch(home + library, /notion\.site\/signed|Slides ’26/);
});

test('Published HTML resolves under the repository path, including deep links', () => {
  const base = 'https://example.org/course/';
  const files = readdirSync('docs', { recursive: true }).filter((f) => f.endsWith('.html'));
  for (const file of files) {
    const page = read(file);
    const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(ids.length, new Set(ids).size, 'Duplicate id in ' + file);
    assert.doesNotMatch(page, /\bGSI\b|winter2026\/eecs|2026\.hotcrp/i);
    assert.doesNotMatch(page, /\bundefined\b/);
    for (const [, href] of page.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const target = new URL(href, base + file);
      if (target.origin !== 'https://example.org') {
        assert.equal(target.protocol, 'https:');
        continue;
      }
      assert.ok(target.href.startsWith(base));
      let path = target.pathname.slice('/course/'.length);
      if (path.endsWith('/')) path += 'index.html';
      assert.ok(existsSync('docs/' + path), file + ' points to missing ' + path);
      if (target.hash)
        assert.ok(
          read(path).includes('id="' + target.hash.slice(1) + '"'),
          file + ' points to ' + href,
        );
    }
  }
  if (term.piazza) {
    for (const page of ['index', 'syllabus']) {
      assert.ok(read('2027/' + page + '.html').includes(term.piazza.replaceAll('&', '&amp;')));
    }
  } else {
    assert.match(read('2027/index.html'), /Piazza <b>TBD<\/b>/);
    assert.ok(!read('2027/index.html').includes('piazza.com/umich'));
  }
});
