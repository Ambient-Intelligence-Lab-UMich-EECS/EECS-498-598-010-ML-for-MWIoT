import { icon as i } from './icons.mjs';
import { studies, studyPanel } from './study-pages.mjs';

const number = (n) => String(n).padStart(2, '0');
const date = (iso) =>
  new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
  });
const route = (m) => m.id + '.html';
const range = (m) => date(m.classes[0].date) + ' – ' + date(m.classes.at(-1).date);

export function catalog(modules, events) {
  const entries = modules.map((m, j) => ({
    ...m,
    order: j + 1,
    classes: events.filter((e) => e.module === m.id),
  }));
  if (entries.some((m) => !m.classes.length))
    throw new Error('A course module has no lecture dates.');
  return entries;
}

export function moduleMenu(modules, current) {
  return `<details class="module-menu${current ? ' selected' : ''}">
    <summary>Modules ${i('down')}</summary>
    <div>${modules.map((m) => `<a href="${route(m)}"${current === m.id ? ' aria-current="page"' : ''}>${i(m.id)}${m.name}<small>${m.classes.length}</small></a>`).join('')}</div>
  </details>`;
}

export function moduleRail(modules, active) {
  const home = !active;
  const links = modules
    .map((m) => {
      const current = m.id === (active || modules[0].id);
      const label = `${i(m.id)}<span class="full-label">${m.label}</span><span class="mini-label">${m.short}</span>`;
      // Ordinary links give a usable index until the carousel has initialized.
      return `<a href="${route(m)}" aria-label="${m.label}" title="${m.name}" data-key="${m.id}" ${current ? 'aria-current="' + (home ? 'true' : 'page') + '"' : ''}>${label}<span class="track"></span></a>`;
    })
    .join('');
  return `<div class="strip"><nav aria-label="${home ? 'Preview a module' : 'All modules'}" class="wrap rail">${links}</nav></div>`;
}

function courseTitle(title) {
  const lines = ['Machine Learning for', 'Computational', 'Sensors', 'on Mobile, Wearable and IoT'];
  if (lines.join(' ') !== title) return title;
  return lines.map((part, n) => `<span class="${['lead', 'core', 'core', 'scope'][n]}">${part}</span>`).join(' ');
}

export function exhibit(modules, active, term) {
  const home = !active;
  const first = active || modules[0];
  const slides = home ? modules : [first];
  return `<section class="exhibit" aria-label="${home ? 'Explore seven course modules' : first.name + ' model'}" ${home ? 'aria-roledescription="carousel"' : ''}>
    <div class="viewport">
      <img class="poster" src="../assets/${home && term.opening ? term.opening : first.id}.webp" alt="${home && term.opening ? 'Seven sensing devices turn into a neural network, then a 3D scan of an apartment' : first.model}" width="640" height="480" fetchpriority="high">
      <canvas aria-label="${first.model}"></canvas>
      ${home ? `<video playsinline loop preload="none" hidden ${term.opening && term.compactOpening ? 'data-compact="../assets/' + term.compactOpening + '.mp4" ' : ''}data-film="${term.opening ? '../assets/' + term.opening + '.mp4' : ''}" aria-label="${term.title}. ${term.code}, Winter ${term.year}."></video>` : ''}
      <div class="view-tools">
        <span class="counter" aria-hidden="true"><b>${number(first.order)}</b> / ${number(modules.length)}</span>
        <div>
          ${home ? '<a class="switch-view" href="preview.html?view=3d" title="Switch to interactive 3D">3D</a>' : ''}
          ${home ? `<button class="sound" type="button" title="Mute music" aria-label="Background music" aria-keyshortcuts="M" aria-pressed="true">${i('silent')}${i('audible')}<span aria-hidden="true">Unmute</span></button>` : ''}
          <button class="explode" type="button" title="Replay this scene" aria-label="Replay this scene">${i('replay')}</button>
          <button class="motion" type="button" title="Pause motion" aria-label="Pause motion">${i('pause')}${i('play')}</button>
          ${home ? `<button class="cinema" type="button" title="Expand film" aria-label="Expand film" aria-expanded="false">${i('expand')}${i('shrink')}</button>` : ''}
        </div>
      </div>
      ${home ? `<button class="prev step" type="button" aria-label="Previous module" aria-keyshortcuts="ArrowLeft">${i('chevron')}</button><button class="next step" type="button" aria-label="Next module" aria-keyshortcuts="ArrowRight">${i('chevron')}</button>` : ''}
    </div>
    ${home ? `<div class="film-title" aria-hidden="true"><img src="../assets/block-m.svg" alt="" width="32" height="23"><span>${term.code}</span><span>Winter ${term.year}</span></div><div class="film-track" aria-hidden="true"></div>` : ''}
    <div class="captions" aria-live="off" aria-atomic="true">
      ${home ? `<div class="course-identity" hidden>
        <span class="mobile-name">University of Michigan</span>
        <strong hidden>Ambient <span>Intelligence</span></strong>
        <span class="film-course">${courseTitle(term.title)}</span>
        <span class="film-edition">${term.code} · Winter ${term.year}</span>
        <div class="hear-slot"><button type="button" class="hear-film" hidden>${i('audible')}<span>Play from start with sound</span></button></div>
      </div>` : ''}
      ${slides
        .map(
          (
            m,
            idx,
          ) => `<div class="caption" data-module="${m.id}" data-poster="../assets/${m.id}.webp" data-model="${m.model}" data-label="${m.name}" ${home ? 'role="group" aria-roledescription="slide" aria-label="' + m.order + ' of ' + modules.length + ' · ' + m.name + '"' : ''} ${idx ? 'hidden' : ''}>
        ${home ? `<span class="mobile-name">${m.name}</span><a href="${route(m)}">${m.question}&#8288;${i('upRight')}</a>` : `<span class="drag">${i('rotate')} Drag to rotate</span><span class="scene-name">${m.label} in action</span>`}
        <p class="devices"><span><small>IN</small>${m.receiver}</span><span><small>OUT</small>${m.source}</span></p>
        <p class="action">${m.action}</p>
        <p class="result">${m.result}</p>
      </div>`,
        )
        .join('')}
    </div>
  </section>`;
}

export function unitHeading(m) {
  return `<li class="unit" id="unit-${m.id}" data-unit="${m.id}">
    <a href="${route(m)}">
      ${i(m.id)}<h3>${m.name}</h3>
      <span class="count">${m.classes.length} lectures</span>
      <span class="unit-link">Explore module ${i('arrow')}</span>
    </a>
  </li>`;
}

export function moduleHero(m) {
  const study = m.id === 'optical' ? { id: 'lidar', link: 'Explore the scan' } : studies[m.id];
  return `<div class="hero-copy">
    <div class="eyebrow">Module ${number(m.order)} <b></b> ${m.classes.length} lectures <b></b> ${range(m)}</div>
    <h1><span class="title-line">${m.name}</span></h1>
    <p class="prompt">${m.question}</p>
    <p>${m.application}</p>
    <div class="hero-links"><a href="#lectures" class="primary">View lectures ${i('arrow')}</a>
    ${study ? `<a class="go" href="#${study.id}">${study.link} ${i('arrow')}</a>` : `<a class="go" href="./#unit-${m.id}">Schedule ${i('arrow')}</a>`}</div>
  </div>`;
}

function lidarLab() {
  return `<section class="lidar-lab" id="lidar" aria-labelledby="scan-name">
  <div class="scan-copy">
    <div class="scan-kicker">Simulated LiDAR</div>
    <h2 id="scan-name">Explore the<br> apartment scan</h2>
    <p>Start at the laser’s height, then raise the slice. At what height do the table legs give way to a tabletop?</p>
    <div class="scan-choice" role="group" aria-label="Point cloud view" hidden>
      <button type="button" aria-pressed="true">Full 3D</button>
      <button type="button" aria-pressed="false">Height slice</button>
    </div>
    <div class="scan-scale">
      <div class="scan-legend"><span>Floor</span><b></b><span>2.6 m</span></div>
      <label class="scan-height" hidden>Height <input type="range" aria-label="Slice height" min="5" max="2605" step="5" value="115"><span>11.5 cm</span></label>
    </div>
    <p class="scan-explain">Color shows height. The robot combines rays at different angles using its known position and orientation.</p>
    <div class="scan-links">
      <a class="scan-film" href="../assets/lidar-2027.mp4">${i('play')} Watch 16s film</a>
      <a class="scan-file" href="../assets/apartment.ply" download="Apartment-LiDAR.ply" aria-label="Download point cloud as PLY">${i('file')} Download PLY</a>
    </div>
  </div>
  <div class="scan-viewer">
    <div class="scan-tools" hidden><span class="scan-size"></span><span class="scan-tip">${i('rotate')} Drag to orbit</span>
      <button type="button" aria-label="Zoom out" title="Zoom out" data-view="out">−</button>
      <button type="button" aria-label="Zoom in" title="Zoom in" data-view="in">+</button>
      <button type="button" aria-label="Reset view" title="Reset view" data-view="reset">${i('replay')}</button>
    </div>
    <div class="scan-stage">
      <img src="../assets/apartment.webp" alt="Colored LiDAR returns outline the walls, cabinets, sofa and tables around the vacuum." width="1144" height="858" loading="lazy">
      <canvas hidden tabindex="0" aria-label="LiDAR reconstruction. Drag or use arrow keys to orbit. Use plus and minus to zoom, Home to reset."></canvas>
    </div>
    <div class="scan-controls" hidden>
      <button type="button" aria-label="Replay scan" title="Replay scan">${i('play')}${i('pause')}${i('replay')}</button>
      <input type="range" min="0" max="4167" step="1" value="4167" aria-label="Scan time">
      <span class="scan-clock"></span>
    </div>
  </div>
  <dialog class="scan-dialog" aria-label="Can a vacuum map your home in 3D?">
    <button type="button" aria-label="Close film">${i('x')}</button>
    <video playsinline controls preload="none" aria-label="A vacuum maps an apartment. A low slice shows the legs of a table. Higher returns reveal the tabletop."></video>
  </dialog>
 </section>`;
}

export function moduleBody(m, modules, readings) {
  const equipment = [
    ['Sensors', m.inputs],
    ['Sources and actuators', m.outputs],
  ];
  const units = [
    ['Original function', m.baseline],
    ['A new use', m.extension],
    ['Machine learning', m.ml],
  ];
  const next = modules[m.order];
  return `<main class="wrap module-content" id="main">${m.id === 'optical' ? '\n    ' + lidarLab() : studyPanel(m)}
    <div class="module-overview">
      <article>
        <h2>How it works</h2>
        <ol class="steps">${units.map(([heading, body], j) => `<li><span>${number(j + 1)}</span><div><h3>${heading}</h3><p>${body}</p></div></li>`).join('')}</ol>
      </article>
      <aside class="kit"><h2>${i(m.id)} Hardware</h2>
        ${equipment.map(([heading, body]) => `<h3>${heading}</h3><p>${body}</p>`).join('')}
        <p class="distinction">${m.distinction}</p>
      </aside>
    </div>
    <section class="lesson-plan" id="lectures"><h2>Lectures</h2>
    ${m.classes
      .map(
        (l) => `<article id="session-${l.number}">
      <div class="lesson-date">
        <a href="./#lecture-${l.number}">Lecture ${number(l.number)} · ${date(l.date)} ${i('arrow')}</a>
        <h3>${l.title}</h3>
      </div>
      <div class="lesson-body">
        <h4>${l.case}</h4><p>${l.basic}</p><p>${l.ml}</p>
        <div class="materials">
          ${readings[l.number]?.length ? `<a href="readings.html#reading-${l.number}">${i('book')} Readings ${i('arrow')}</a>` : '<span class="pending">Readings <b>TBD</b></span>'}
          ${l.slides ? `<a href="${l.slides.replaceAll('&', '&amp;')}" target="_blank" rel="noopener noreferrer">${i('file')} Slides ${i('upRight')}</a>` : '<span class="pending">Slides <b>TBD</b></span>'}
        </div>
      </div>
    </article>`,
      )
      .join('')}</section>
    <div class="continue"><a href="./#schedule">All sessions</a><a href="${next ? route(next) : 'project.html'}">${next ? next.name : 'Team project'} ${i('arrow')}</a></div>
  </main>`;
}
