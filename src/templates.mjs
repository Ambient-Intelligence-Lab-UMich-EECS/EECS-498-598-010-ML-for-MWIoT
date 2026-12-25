import { icon as i } from './icons.mjs';

const labels = {
  schedule: 'Schedule',
  syllabus: 'Syllabus',
  assignments: 'Assignments',
  readings: 'Readings',
  project: 'Project',
};
const html = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const two = (v) => String(v).padStart(2, '0');
const date = (iso, opts) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
const day = (d) => date(d, { weekday: 'short' });
const short = (d) => date(d, { month: 'short', day: 'numeric' });
const ref = (href, text, attrs = '') => `<a href="${html(href)}" ${attrs}>${text}</a>`;
const ext = (href, text) =>
  ref(href, text + i('upRight'), 'target="_blank" rel="noopener noreferrer"');

function header(key, term, years) {
  return `<header id="top">
    <div class="wrap bar">
      <a class="brand" href="./"><img src="../assets/block-m.svg" alt="Michigan" width="44" height="32"><span>${term.code}</span></a>
      <nav id="main-nav" aria-label="Course">
        ${Object.entries(labels)
          .map(([k, label]) =>
            ref(
              k === 'schedule' ? (key === k ? '#schedule' : './#schedule') : k + '.html',
              label,
              k === key ? 'aria-current="page"' : '',
            ),
          )
          .join('')}
      </nav>
      <details class="terms">
        <summary>${i('calendar')} Winter ${term.year}${i('down')}</summary>
        <div class="term-list">${years.map((y) => ref('../' + y + '/', 'Winter ' + y + (y === term.year ? i('check') : ''))).join('')}
          ${ext(term.archive, 'Winter 2026')}</div>
      </details>
      <button class="nav-toggle" aria-label="Toggle navigation" aria-expanded="false" aria-controls="main-nav">${i('menu')}${i('x')}</button>
    </div>
  </header>`;
}
function instrument(key) {
  const title = {
    schedule: 'Exploded view of a wearable sensor',
    syllabus: 'Assembled wearable',
    assignments: 'Embedded processor and circuit board',
    project: 'Optical sensing module',
    readings: 'Signal on the display',
  }[key];
  return `<figure class="stage">
    <img src="../assets/sensor.webp" alt="Exploded view of a smartwatch with a display, a circuit board and an optical sensor" width="480" height="480">
    <canvas aria-label="${title}. Drag or use the left and right arrow keys to rotate. Home resets rotation."></canvas>
    <figcaption>
      <span>${i('rotate')} Drag to rotate</span>
      ${key === 'schedule' ? `<button type="button" class="assembly" aria-label="Assemble watch" aria-pressed="false" title="Assemble watch">${i('layers')}</button>` : ''}
      <button type="button" class="pause" aria-label="Pause animation">${i('pause')}${i('play')}</button>
    </figcaption>
  </figure>`;
}
function hero(key, term) {
  const home = key === 'schedule';
  const text = {
    syllabus: ['Course syllabus', 'Course goals, prerequisites, grading and class logistics.'],
    assignments: [
      'Assignments',
      'Active ultrasound, embedded speech processing and paper reviews.',
    ],
    readings: ['Course readings', 'Research papers and further reading by lecture.'],
    project: [
      'Team project',
      'Design, build and evaluate a sensing system with on-device machine learning.',
    ],
  }[key];
  const pm = (value) => value.split(':').map(Number);
  const [a, b] = pm(term.start),
    [c, d] = pm(term.end);
  const hours = `${a % 12 || 12}:${two(b)}${a < 12 && c >= 12 ? ' AM' : ''}–${c % 12 || 12}${d ? ':' + two(d) : ''} ${c >= 12 ? 'PM' : 'AM'}`;
  return `<div class="banner">
    <div class="grid-art"></div><canvas class="wave" aria-hidden="true"></canvas>
    <div class="wrap hero">
      <div class="hero-copy">
        <div class="eyebrow">${home ? 'University of Michigan' : term.code} <b></b> ${home ? '3 credits' : 'Winter ' + term.year}</div>
        ${
          home
            ? `
        <h1>Machine Learning for<br>Computational Sensors<br><span>on Mobile, Wearable &amp; IoT</span></h1>
        <div class="facts">
          <span>${i('user')}${ext(term.profile, term.instructor)}</span>
          <span>${i('clock')}${html(term.days)} · ${hours}</span>
          <span>${i('pin')}${term.location}</span>
        </div>
        <div class="hero-links">
          <a href="#schedule" class="primary">View schedule ${i('arrow')}</a>
          <span class="piazza">${i('chat')} ${term.piazza ? ext(term.piazza, 'Piazza') : 'Piazza <b>TBD</b>'}</span>
        </div>`
            : `<h1>${text[0]}</h1><p>${text[1]}</p>`
        }
      </div>
      ${instrument(key)}
    </div>
  </div>`;
}

function papers(items) {
  return [false, true]
    .map((extra) => {
      const group = items.filter((p) => p.extra === extra);
      return !group.length
        ? ''
        : `<div class="paper-group"><h3>${extra ? 'Supplementary' : 'Assigned papers'}</h3><ul>
      ${group.map((p) => `<li>${ext(p.url, html(p.title))}</li>`).join('')}</ul></div>`;
    })
    .join('');
}
function event(entry, readings) {
  const { number: n, date: d, title, group, slides, kind, section } = entry;
  const list = readings[n];
  const project = group === 'Project' || kind === 'project' || entry.presentation;
  const categories = [
    n ? 'lectures' : '',
    kind === 'assignment' ? 'assignments' : '',
    project ? 'project' : '',
  ].join(' ');
  const label = n
    ? 'Lecture ' + two(n)
    : { break: 'No class', assignment: 'Assignment', project: 'Project' }[kind];
  const deeplink =
    kind === 'assignment'
      ? 'assignments.html#' + section
      : project
        ? 'project.html#milestones'
        : n === 1
          ? 'syllabus.html'
          : '';
  const hasReadings = !!list?.length;
  const edition = entry.slidesYear ? ' ’' + String(entry.slidesYear).slice(-2) : '';
  const materials = [
    slides ? ext(slides, i('file') + 'Slides' + edition) : '',
    hasReadings
      ? `<button type="button" aria-expanded="false" aria-controls="papers-${n}">${i('book')} Readings ${i('down')}</button>`
      : '',
    deeplink
      ? ref(deeplink, (n === 1 ? 'Syllabus' : project ? 'Project' : 'Assignment') + i('arrow'))
      : '',
  ].join('');
  return `<li class="event ${kind || 'lecture'}" ${n ? `id="lecture-${n}"` : ''} data-types="${categories.trim()}" data-keywords="${html(group || '')} ${d ? date(d, { month: 'long' }) : ''}">
    <div class="row">
      <div class="date">${d ? `<time datetime="${d}">${short(d)}</time> <span>${day(d)}</span>` : '<span>TBD</span>'}</div>
      <div class="type"><span>${label}</span></div>
      <div class="topic">${html(title)}</div>
      <div class="materials">${materials}</div>
    </div>
    ${hasReadings ? `<div class="inline-papers" id="papers-${n}">${papers(list)}</div>` : ''}
  </li>`;
}
function search(target) {
  return `<label class="search">${i('search')}<input type="search" placeholder="Search ${target}" aria-label="Search ${target}" autocomplete="off"><kbd>/</kbd></label>`;
}
const empty = `<div class="empty" hidden>No matches. <button type="button">Clear filters</button></div><span class="sr" role="status"></span>`;

function scheduleRows(events, readings) {
  let previous = 'Introduction';
  return events
    .map((e) => {
      const section = e.group && e.group !== previous;
      if (e.group) previous = e.group;
      const heading = section
        ? `<li class="unit"><h3>${e.group === 'Project' ? 'Project presentations' : html(e.group)}</h3></li>`
        : '';
      return heading + event(e, readings);
    })
    .join('');
}

function schedule(events, readings) {
  const archiveNotes = [
    ...new Set(events.filter((e) => e.slides && e.slidesYear).map((e) => e.slidesYear)),
  ]
    .map((year) => 'Slides marked ’' + String(year).slice(-2) + ' are from Winter ' + year + '.')
    .join(' ');
  return `<main class="wrap timetable" id="schedule">
    <div class="schedule-head">
      <h2>Course Schedule</h2>
      <a class="download" href="schedule.ics" download title="Download all class meetings as an iCalendar file">${i('add')} Add to calendar</a>
    </div>
    <p class="tentative">Topics and readings are tentative. ${archiveNotes}</p>
    <div class="tools">
      <div class="filters" role="group" aria-label="Filter events">
        ${['All events', 'Lectures', 'Assignments', 'Project'].map((filter, index) => `<button type="button" aria-pressed="${index === 0}" data-type="${index ? filter.toLowerCase() : ''}">${filter}</button>`).join('')}
      </div>
      ${search('schedule')}
    </div>
    <div class="columns row" aria-hidden="true"><span>Date</span><span>Session</span><span>Topic</span><span>Materials</span></div>
    <ol class="events">${scheduleRows(events, readings)}</ol>
    ${empty}
  </main>`;
}

function readingLibrary(events, readings) {
  const related = events.filter((e) => readings[e.number]?.length);
  let current = '';
  return `<main class="wrap library" id="main">
    <div class="shelf"><p>Provisional list · ${ref('assignments.html#reviews', 'Review guidelines ' + i('arrow'))}</p>${search('readings')}</div>
    ${related
      .map((e) => {
        const newGroup = current !== e.group;
        current = e.group;
        return `${newGroup ? `<h2>${html(e.group)}</h2>` : ''}
        <article data-keywords="${html(e.group)}" id="reading-${e.number}">
          <div><a href="./#lecture-${e.number}">Lecture ${two(e.number)} · ${short(e.date)} ${i('arrow')}</a>
          <h3>${html(e.title)}</h3></div><div>${papers(readings[e.number])}</div>
        </article>`;
      })
      .join('')}
    ${empty}
  </main>`;
}
function article(term, sections) {
  return `<main class="wrap document" id="main">
    <aside><nav aria-label="On this page"><h2>On this page</h2>
      ${sections.map((s) => ref('#' + s.id, s.title)).join('')}
    </nav></aside>
    <article>
      <p class="note">Winter ${term.year} draft · Grading and policies are subject to change.</p>
      ${sections.map((s) => `<section id="${s.id}"><h2>${s.title}</h2>${s.html}</section>`).join('')}
    </article>
  </main>`;
}

function footer(term) {
  return `<footer><div class="wrap">
    <a class="brand" href="./"><img src="../assets/block-m.svg" alt="Michigan" width="36" height="26"><span>${term.code}</span></a>
    <div>${ext(term.listing, 'Course listing')}${ext(term.registrar, 'Academic calendar')}${ext('https://ambient-intelligence-lab-umich-eecs.github.io/ami_lab_website/', 'Ambient Intelligence Lab')}</div>
    <a href="#top" aria-label="Back to top">${i('top')}</a>
  </div></footer>`;
}
export function pages(term, years, events, readings, sections) {
  return Object.fromEntries(
    Object.keys(labels).map((key) => {
      const home = key === 'schedule';
      const name = home ? 'index' : key;
      const title = `${home ? term.title : labels[key]} · ${term.code} · Winter ${term.year}`;
      const content = home
        ? schedule(events, readings)
        : key === 'readings'
          ? readingLibrary(events, readings)
          : article(term, sections[key]);
      return [
        name,
        `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${html(title)}</title>
<meta name="description" content="University of Michigan · ${html(term.title)}. Winter ${term.year} course ${labels[key].toLowerCase()} with ${term.instructor}.">
<meta name="theme-color" content="#04172f">
<link rel="icon" href="../assets/block-m.svg" type="image/svg+xml">
<link rel="preload" href="../assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/site.css">
<script>document.documentElement.classList.add('js')</script>
<script src="../assets/ui.js" defer></script>
<script type="module" src="../assets/viewer.js"></script>
</head>
<body data-page="${key}">
  <a class="skip" href="#${home ? 'schedule' : 'main'}">Skip to ${home ? 'schedule' : 'content'}</a>
  ${header(key, term, years)}
  ${hero(key, term)}
  ${content}
  ${footer(term)}
</body>
</html>\n`,
      ];
    }),
  );
}
