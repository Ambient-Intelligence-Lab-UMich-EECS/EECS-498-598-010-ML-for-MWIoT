import {
  moduleMenu,
  exhibit,
  moduleRail,
  moduleHero,
  moduleBody,
  unitHeading,
} from './module-pages.mjs';
import { icon as i } from './icons.mjs';
import { program } from './film-clock.js';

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
// Course links are often shared before a student has visited the site.
// Use an absolute URL so the main redirect and the term page share a card.
export function linkCard(term, modules, preview = false) {
  if (!term.shareImage) return '';
  const artwork = new URL('../assets/' + term.shareImage, term.url).href;
  const hook = modules.filter((m) => ['acoustic', 'radio'].includes(m.id))
    .map((m) => m.question).join(' ');
  const canonical = preview ? new URL('preview.html?view=cinema', term.url).href : term.url;
  return `<meta property="og:type" content="website">
<meta property="og:site_name" content="University of Michigan · Winter ${term.year}">
<meta property="og:title" content="${html(term.code)} · ${html(term.title)}">
<meta property="og:description" content="${html(hook)} Explore seven sensing applications with ${html(term.instructor)} at Michigan.">
<meta property="og:url" content="${html(canonical)}">
<meta property="og:image" content="${html(artwork)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${html(term.title)} · Seven sensors from a ranging module to smart glasses">
<meta name="twitter:card" content="summary_large_image">`;
}
const two = (v) => String(v).padStart(2, '0');
const date = (iso, opts) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', ...opts });
const day = (d) => date(d, { weekday: 'short' });
const short = (d) => date(d, { month: 'short', day: 'numeric' });
const ref = (href, text, attrs = '') => `<a href="${html(href)}" ${attrs}>${text}</a>`;
const ext = (href, text) =>
  ref(href, text + i('upRight'), 'target="_blank" rel="noopener noreferrer"');

function header(key, term, years, modules, active) {
  const currentTerm = `${i('calendar')} Winter ${term.year}`;
  const termPicker =
    years.length === 1
      ? `<span class="terms">${currentTerm}</span>`
      : `<details class="terms">
        <summary>${currentTerm}${i('down')}</summary>
        <div class="term-list">${years.map((y) => ref('../' + y + '/', 'Winter ' + y + (y === term.year ? i('check') : ''))).join('')}</div>
      </details>`;
  return `<header id="top">
    <div class="wrap bar">
      <a class="brand" href="./"><img src="../assets/block-m.svg" alt="Michigan" width="44" height="32"><span>${term.code}</span></a>
      <nav id="main-nav" aria-label="Course">
        ${Object.entries({ schedule: labels.schedule, modules: 'Modules', ...labels })
          .map(([k, label]) =>
            k === 'modules'
              ? moduleMenu(modules, active?.id)
              : ref(
                  k === 'schedule' ? (key === k ? '#schedule' : './#schedule') : k + '.html',
                  label,
                  k === key ? 'aria-current="page"' : '',
                ),
          )
          .join('')}
      </nav>
      ${termPicker}
      <button class="nav-toggle" aria-label="Toggle navigation" aria-expanded="false" aria-controls="main-nav">${i('menu')}${i('x')}</button>
    </div>
  </header>`;
}
function dial() {
  return `<svg class="dial" viewBox="-250 -250 500 500" aria-hidden="true" fill="none" stroke="currentColor">
    <circle r="215" opacity=".42"/>
    <circle r="229" pathLength="120" stroke-dasharray=".08 .92" stroke-width="6"/>
    <circle r="226" pathLength="24" stroke-dasharray=".024 .976" stroke-width="12" stroke="#91cfff"/>
    <path d="M-244 0H244 M0 -240V240" stroke-dasharray="2 6" opacity=".55"/>
    <path d="M-241 0h24 M217 0h24 M0 -241v24 M0 217v24" stroke="#b1e7ff" stroke-width="1.5"/>
    <g class="needle" stroke="var(--maize)">
      <path d="M-34 -212.3a215 215 0 0 1 68 0" stroke-width="2.5"/>
      <path d="M-5 -242h10L0 -234Z" fill="var(--maize)"/>
      <path d="M0 -231v27" stroke-width="2"/>
    </g>
  </svg>`;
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
    ${key === 'schedule' ? dial() : ''}
    <img src="../assets/sensor.webp" alt="Exploded view of a smartwatch with a display, a circuit board and an optical sensor" width="480" height="480">
    <canvas aria-label="${title}. Drag or use the left and right arrow keys to rotate. Home resets rotation."></canvas>
    <figcaption>
      ${key === 'schedule' ? '<span class="yaw" aria-hidden="true"></span>' : ''}
      <span>${i('rotate')} Drag to rotate</span>
      ${key === 'schedule' ? `<button type="button" class="assembly" aria-label="Assemble watch" aria-pressed="false" title="Assemble watch">${i('layers')}</button>` : ''}
      <button type="button" class="pause" aria-label="Pause animation">${i('pause')}${i('play')}</button>
    </figcaption>
  </figure>`;
}
function hero(key, term, modules, active, gallery) {
  const home = key === 'schedule';
  const runtime = program(modules.map((m) => m.id)).duration;
  const length = Math.floor(runtime / 60) + ':' + two(runtime % 60);
  const text = {
    syllabus: ['Course syllabus', 'Course goals, prerequisites, grading and class logistics.'],
    assignments: [
      'Assignments',
      'Active ultrasound, embedded speech processing and paper reviews.',
    ],
    readings: ['Course readings', 'Assigned papers and supplementary reading by lecture.'],
    project: [
      'Team project',
      'Design, build and evaluate a sensing system with on-device machine learning.',
    ],
  }[key];
  const pm = (value) => value.split(':').map(Number);
  const [a, b] = pm(term.start),
    [c, d] = pm(term.end);
  const hours = `${a % 12 || 12}:${two(b)}${a < 12 && c >= 12 ? ' AM' : ''}–${c % 12 || 12}${d ? ':' + two(d) : ''} ${c >= 12 ? 'PM' : 'AM'}`;
  return `<div class="banner${gallery ? ' gallery' : ''}">
    ${gallery ? '' : '<div class="grid-art"></div>'}
    ${!gallery && !home ? '<canvas class="wave" aria-hidden="true"></canvas>' : ''}
    <div class="wrap hero">
      ${
        active
          ? moduleHero(active)
          : `<div class="hero-copy">
        <div class="eyebrow">${home ? 'University of Michigan' : term.code} <b></b> ${home ? '3 credits' : 'Winter ' + term.year}</div>
        ${
          home
            ? `
        <h1>
          <span class="title-line">Machine Learning for</span>
          <span class="title-line title-sensors">Computational Sensors</span>
          <span class="title-line title-context">on Mobile, Wearable &amp; IoT</span>
        </h1>
        <div class="facts">
          <span>${i('user')}${ext(term.profile, term.instructor)}</span>
          <span>${i('clock')}${html(term.days)} · ${hours}</span>
          <span>${i('pin')}${term.location}</span>
        </div>
        <div class="hero-links">
          <a href="#schedule" class="primary">View schedule ${i('arrow')}</a>
          ${term.opening ? `<a class="watch-film" href="preview.html?view=cinema" aria-label="Watch film, ${length}" title="Watch the course film from the beginning">${i('play')}Watch film <small>${length}</small></a>` : ''}
          <span class="piazza">${i('chat')} ${term.piazza ? ext(term.piazza, 'Piazza') : 'Piazza <b>TBD</b>'}</span>
        </div>`
            : `<h1><span class="title-line">${text[0]}</span></h1><p>${text[1]}</p>`
        }
      </div>`
      }
      ${gallery ? exhibit(modules, active, term) : instrument(key)}
    </div>
    ${gallery ? moduleRail(modules, active?.id) : ''}
  </div>`;
}

function papers(items) {
  return [false, true]
    .map((extra) => {
      const group = items.filter((p) => Boolean(p.extra) === extra);
      return !group.length
        ? ''
        : `<div class="paper-group"><h3>${extra ? 'Supplementary' : 'Assigned papers'}</h3><ul>
      ${group.map((p) => `<li>${ext(p.url, html(p.title))}</li>`).join('')}</ul></div>`;
    })
    .join('');
}
function event(entry, readings, m) {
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
  const regular = n && !project;
  const pending = (what) => (regular ? '<span class="pending">' + what + ' <b>TBD</b></span>' : '');
  const materials = [
    slides ? ext(slides, i('file') + 'Slides') : pending('Slides'),
    hasReadings
      ? `<button type="button" aria-expanded="false" aria-controls="papers-${n}">${i('book')} Readings ${i('down')}</button>`
      : pending('Readings'),
    deeplink
      ? ref(deeplink, (n === 1 ? 'Syllabus' : project ? 'Project' : 'Assignment') + i('arrow'))
      : '',
  ].join('');
  return `<li class="event ${kind || 'lecture'}" ${n ? `id="lecture-${n}"` : ''} data-types="${categories.trim()}" data-owner="${m?.id || ''}" data-keywords="${html([group, entry.case, entry.basic, entry.ml, entry.intro].filter(Boolean).join(' '))} ${d ? date(d, { month: 'long' }) : ''}">
    <div class="row">
      <div class="date">${d ? `<time datetime="${d}">${short(d)}</time> <span>${day(d)}</span>` : '<span>TBD</span>'}</div>
      <div class="type"><span>${label}</span></div>
      <div class="topic">${m ? ref(m.id + '.html#session-' + n, html(title) + i('upRight')) : html(title)}${entry.intro ? `<p>${html(entry.intro)}</p>` : ''}</div>
      <div class="materials">${materials}</div>
    </div>
    ${hasReadings ? `<div class="inline-papers" id="papers-${n}">${papers(list)}</div>` : ''}
  </li>`;
}
function search(target) {
  return `<label class="search">${i('search')}<input type="search" placeholder="Search ${target}" aria-label="Search ${target}" autocomplete="off"><kbd>/</kbd></label>`;
}
const empty = `<div class="empty" hidden>No matches. <button type="button">Clear filters</button></div><span class="sr" role="status"></span>`;

function scheduleRows(events, readings, modules) {
  return events
    .map((e) => {
      const m = modules.find((m) => m.id === e.module);
      const heading = m && m.classes[0] === e ? unitHeading(m) : '';
      return heading + event(e, readings, m);
    })
    .join('');
}

function schedule(events, readings, modules) {
  return `<main class="wrap timetable" id="schedule">
    <div class="schedule-head">
      <h2>Course Schedule</h2>
      <a class="download" href="schedule.ics" download title="Download all class meetings as an iCalendar file">${i('add')} Add to calendar</a>
    </div>
    <p class="tentative">Topics are tentative. Slides and readings will appear here as they become available.</p>
    <div class="tools">
      <div class="filters" role="group" aria-label="Filter events">
        ${['All events', 'Lectures', 'Assignments', 'Project'].map((filter, index) => `<button type="button" aria-pressed="${index === 0}" data-type="${index ? filter.toLowerCase() : ''}">${filter}</button>`).join('')}
      </div>
      ${search('schedule')}
    </div>
    <div class="columns row" aria-hidden="true"><span>Date</span><span>Session</span><span>Topic</span><span>Materials</span></div>
    <ol class="events">${scheduleRows(events, readings, modules)}</ol>
    ${empty}
  </main>`;
}

function readingLibrary(events, readings) {
  const related = events.filter((e) => e.module || e.number === 1);
  let current = '';
  return `<main class="wrap library" id="main">
    <div class="shelf"><p>${related.some((e) => readings[e.number]?.length) ? 'By lecture' : 'Readings TBD'} · ${ref('assignments.html#reviews', 'Review guidelines ' + i('arrow'))}</p>${search('readings')}</div>
    ${related
      .map((e) => {
        const newGroup = current !== e.group;
        current = e.group;
        return `${newGroup ? `<h2>${ref(e.module ? e.module + '.html' : './#lecture-1', html(e.group) + ' ' + i('arrow'))}</h2>` : ''}
        <article data-keywords="${html(e.group)}" id="reading-${e.number}">
          <div><a href="./#lecture-${e.number}">Lecture ${two(e.number)} · ${short(e.date)} ${i('arrow')}</a>
          <h3>${html(e.title)}</h3></div><div>${readings[e.number]?.length ? papers(readings[e.number]) : '<span class="pending">Readings <b>TBD</b></span>'}</div>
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
    <div>${term.presentation ? `<a href="../assets/${term.presentation}.mp4" download="EECS-498-598-Winter-${term.year}.mp4" title="Download the course film in 16:9">Film (MP4)</a><a href="../assets/${term.presentation}.en.vtt" download="EECS-498-598-Winter-${term.year}.en.vtt" title="Download English captions for the course film">Captions (VTT)</a>` : ''}<a href="../assets/credits.txt">3D credits</a>${ext(term.listing, 'Course listing')}${ext(term.registrar, 'Academic calendar')}${ext('https://ambient-intelligence-lab-umich-eecs.github.io/ami_lab_website/', 'Ambient Intelligence Lab')}</div>
    <a href="#top" aria-label="Back to top">${i('top')}</a>
  </div></footer>`;
}
export function pages(term, years, events, readings, sections, modules) {
  for (const m of modules) for (const e of m.classes) e.group = m.name;
  return Object.fromEntries(
    [...Object.keys(labels), 'preview', ...modules.map((m) => m.id)].map((page) => {
      const preview = page === 'preview';
      const key = preview ? 'schedule' : page;
      const active = modules.find((m) => m.id === key);
      const home = key === 'schedule';
      const name = page === 'schedule' ? 'index' : page;
      const film = preview || (home && term.openingOnHome === true);
      const gallery = film || !!active;
      const title = `${preview ? 'Course film · ' : ''}${home ? term.title : active?.name || labels[key]} · ${term.code} · Winter ${term.year}`;
      const content = active
        ? moduleBody(active, modules, readings)
        : home
          ? schedule(events, readings, modules)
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
<meta name="description" content="University of Michigan · ${html(term.title)}. Winter ${term.year} course ${(active?.name || labels[key]).toLowerCase()} with ${term.instructor}.">
${home ? linkCard(term, modules, preview) : ''}
${preview ? '<meta name="robots" content="noindex">' : ''}
<meta name="theme-color" content="#04172f">
<link rel="icon" href="../assets/block-m.svg" type="image/svg+xml">
<link rel="preload" href="../assets/oxanium.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/inter.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../assets/site.css">
<script>document.documentElement.classList.add('js')</script>
<script src="../assets/ui.js" defer></script>
<script type="module" src="../assets/${film ? 'film' : active ? 'carousel' : 'viewer'}.js"></script>
</head>
<body data-page="${active ? 'module' : key}">
  <a class="skip" href="#${home ? 'schedule' : 'main'}">Skip to ${home ? 'schedule' : 'content'}</a>
  ${header(key, term, years, modules, active)}
  ${hero(key, term, modules, active, gallery)}
  ${content}
  ${footer(term)}
</body>
</html>\n`,
      ];
    }),
  );
}
