import test from 'node:test';
import assert from 'node:assert/strict';
import { openSync, readSync, closeSync, readFileSync } from 'node:fs';

const read = (f) => readFileSync(f, 'utf8');
const issue = JSON.parse(read('terms/2027/term.json'));
const modules = JSON.parse(read('terms/2027/modules.json'));
const home = read('docs/2027/index.html');
const player = read('docs/2027/preview.html');
const base = 'docs/assets/';

// The MP4 fast-start header contains the video format, clock and exact
// chapter timing. Read only that header, even for the larger widescreen cut.
function movieHeader(file) {
  const fd = openSync(base + file + '.mp4', 'r');
  try {
    const bytes = Buffer.alloc(1024 * 1024);
    const header = bytes.subarray(0, readSync(fd, bytes));
    const start = header.indexOf('moov');
    const mdat = header.indexOf('mdat');
    assert.ok(start > 0 && mdat > start, file + ' must be streamable');
    const result = header.subarray(start, mdat);
    assert.equal(result.includes('LOCAL TEST ONLY'), false);
    assert.ok(result.includes('mp4a'));
    assert.ok(result.includes('soun'));
    return result;
  } finally {
    closeSync(fd);
  }
}

function checkMovie(file, width, height) {
  const bytes = movieHeader(file);
  const avc = bytes.indexOf('avc1');
  assert.ok(avc > 0);
  assert.equal(bytes.readUInt16BE(avc + 28), width);
  assert.equal(bytes.readUInt16BE(avc + 30), height);

  const time = bytes.indexOf('stts');
  const mdhd = bytes.indexOf('mdhd');
  assert.ok(time > 0 && mdhd > 0);
  const scale = bytes.readUInt32BE(mdhd + (bytes[mdhd + 4] === 1 ? 24 : 16));
  assert.equal(bytes.readUInt32BE(time + 8), 1, 'Constant frame duration');
  assert.equal(bytes.readUInt32BE(time + 12), 4320);
  assert.equal(scale / bytes.readUInt32BE(time + 16), 60);

  const chpl = bytes.indexOf('chpl');
  assert.ok(chpl > 0);
  assert.equal(bytes[chpl + 12], 9);
  let cursor = chpl + 13;
  const titles = [];
  for (let index = 0; index < 9; index++) {
    assert.equal(Number(bytes.readBigUInt64BE(cursor)) / 1e7, index * 8);
    const end = cursor + 9 + bytes[cursor + 8];
    titles.push(bytes.toString('utf8', cursor + 9, end));
    cursor = end;
  }
  assert.ok(titles[0].includes(issue.title));
  assert.equal(titles[0].includes('Ambient Intelligence'), false);
  assert.ok(titles[8].startsWith('Ambient Intelligence'));
  assert.ok(titles[8].includes(issue.code));
  assert.ok(titles[8].endsWith('Winter ' + issue.year));
  for (const [index, m] of modules.entries()) {
    assert.ok(titles[index + 1].endsWith(m.question), m.id);
  }
}

test('The 2027 film, compact stream and downloadable edit share nine 60 fps chapters', () => {
  const { opening, compactOpening, presentation } = issue;
  if (opening) {
    checkMovie(opening, 1024, 768);
    if (compactOpening) {
      checkMovie(compactOpening, 768, 576);
      assert.ok(player.includes('data-compact="../assets/' + compactOpening + '.mp4?v='));
    }
  }
  if (presentation) {
    checkMovie(presentation, 1440, 810);
    assert.ok(home.includes('href="../assets/' + presentation + '.mp4?v='));
    assert.ok(home.includes('href="../assets/' + presentation + '.en.vtt?v='));
    const captions = read(base + presentation + '.en.vtt');
    assert.ok(captions.startsWith('WEBVTT'));
    assert.equal(captions.match(/ --> /g).length, 18);
    assert.ok(captions.includes('00:01:08.000 --> 00:01:12.000'));
    assert.ok(captions.includes(issue.code + ' · Winter ' + issue.year));
    assert.ok(captions.indexOf('Ambient Intelligence') > captions.indexOf('00:01:04.000 -->'));
    for (const item of modules) assert.ok(captions.includes(item.question));
  }
});
