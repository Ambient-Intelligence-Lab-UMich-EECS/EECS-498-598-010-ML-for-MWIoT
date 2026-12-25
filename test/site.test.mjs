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
    const d = lectures[j].date.replaceAll('-', '');
    assert.ok(entry.includes('DTSTART;TZID=America/Detroit:' + d + 'T163000'));
    assert.ok(entry.includes('DTEND;TZID=America/Detroit:' + d + 'T180000'));
    assert.ok(entry.includes(term.url + '#lecture-' + (j + 1) + '\r\n'));
  }
});

test('Each reading pair is attached to its lecture with HTTPS resources', () => {
  assert.equal(Object.keys(readings).length, 22);
  for (const [n, papers] of Object.entries(readings)) {
    assert.ok(lectures.some((e) => e.number === Number(n)));
    assert.equal(papers.filter((p) => !p.extra).length, 2);
    for (const p of papers) assert.equal(new URL(p.url).protocol, 'https:');
  }
  assert.equal(Object.values(readings).flat().length, 63);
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
