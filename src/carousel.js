import { ease, makeStage, timeline, timing } from './motion.js';
import { initLab } from './scan-lab.js';
import { initStudy } from './chapter-study.js';

const box = document.querySelector('.exhibit');
const banner = box.closest('.banner');
const viewport = box.querySelector('.viewport');
const captions = box.querySelector('.captions');
const slides = [...captions.querySelectorAll('.caption')];
const ids = slides.map((el) => el.dataset.module);
const home = ids.length > 1;
const rail = banner.querySelector('.rail');
const tabs = [...rail.querySelectorAll('[data-key]')];
const counter = box.querySelector('.counter b');
const canvas = box.querySelector('canvas');
const poster = box.querySelector('.poster');
const pause = box.querySelector('.motion');
const replay = box.querySelector('.explode');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const wrap = (i) => (i + ids.length) % ids.length;
const preview = 1.65;

let stage,
  lost = false,
  visible = true;
let frame = 0,
  last = 0;
let playing = !reduced.matches,
  playOnce = false;
let current = 0,
  shown = 0,
  seconds = playing ? 0 : preview;
let turn = null,
  queued = null;
let yaw = 0,
  tilt = 0,
  drag = null;
const hasStage = () => stage && !lost;
const selected = () => queued?.to ?? turn?.to ?? current;
const rotatable = () => hasStage() && !turn && seconds < timing.pull;
const reading = () =>
  captions.contains(document.activeElement) && document.activeElement.matches(':focus-visible');

function request() {
  if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
}

// Start the scene once the close-up is visible. Spread the following
// instrument and application across different idle slots in this shot.
const prepared = new Set();
function warm(index, kind) {
  const key = ids[index] + '/' + kind;
  if (!hasStage() || prepared.has(key)) return;
  prepared.add(key);
  const work = () => {
    if (!visible || document.hidden || !hasStage() || drag) {
      prepared.delete(key);
      return;
    }
    try {
      stage.preload(ids[index], kind);
    } catch (error) {
      console.warn('Could not prepare ' + key + ' in advance.', error);
    }
  };
  if (window.requestIdleCallback) window.requestIdleCallback(work, { timeout: 650 });
  else setTimeout(work, 50);
}

function play(active) {
  playing = active;
  playOnce = false;
  pause.title = active ? 'Pause motion' : 'Play motion';
  pause.setAttribute('aria-label', pause.title);
  box.classList.toggle('paused', !active);
  banner.classList.toggle('still', !active);
  if (!active && turn) turn.forced = false;
  last = 0;
  request();
}
function updatePoster() {
  poster.src = slides[shown].dataset.poster;
  poster.alt = slides[shown].dataset.model;
}
function fallback(error) {
  if (error) console.warn('Using the instrument posters.', error);
  box.classList.remove('ready');
  canvas.tabIndex = -1;
  poster.tabIndex = home ? 0 : -1;
  pause.hidden = !home;
  updatePoster();
}

// Reveal a narrow-screen selection horizontally without moving the page.
function reveal(tab, animate) {
  if (!tab || rail.scrollWidth <= rail.clientWidth) return;
  const item = tab.getBoundingClientRect();
  const bounds = rail.getBoundingClientRect();
  if (item.left >= bounds.left && item.right <= bounds.right) return;
  rail.scrollTo({
    left: rail.scrollLeft + item.left - bounds.left + (item.width - bounds.width) / 2,
    behavior: animate && !reduced.matches ? 'smooth' : 'instant',
  });
}
function highlight(index) {
  if (!home || tabs[index].hasAttribute('aria-current')) return;
  tabs.forEach((tab, i) => {
    if (i === index) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  });
  reveal(tabs[index], true);
}
function label(index) {
  const slide = slides[index];
  banner.dataset.module = ids[index];
  if (switchView) switchView.href = 'preview.html?module=' + ids[index];
  const hint = home
    ? 'Swipe or use the left and right arrow keys to change module.'
    : 'Use the left and right arrow keys to rotate the sensor.';
  canvas.setAttribute(
    'aria-label',
    slide.dataset.model + '. Drag the sensor to rotate. Click or press Enter to replay. ' + hint,
  );
  if (!home) return;
  if (counter) counter.textContent = String(index + 1).padStart(2, '0');
  if (shown === index) return;
  const followFocus = slides[shown].contains(document.activeElement);
  slides[shown].hidden = true;
  slide.hidden = false;
  shown = index;
  if (followFocus) slide.querySelector('a')?.focus({ preventScroll: true });
  if (!hasStage()) updatePoster();
}

function syncText() {
  const arrival = turn && turn.progress >= 0.5;
  const index = arrival ? turn.to : current;
  if (shown !== index) label(index);
  const phase = timeline(arrival ? turn.nextTime : seconds).phase;
  if (box.dataset.phase !== phase) {
    box.dataset.phase = phase;
    banner.dataset.phase = phase;
  }
  box.toggleAttribute('data-draggable', Boolean(rotatable()));
  if (home) {
    const active = turn?.auto ? index : selected();
    highlight(active);
    const progress =
      !playing && reduced.matches
        ? 1
        : arrival || active !== current
          ? 0
          : seconds / timing.duration;
    tabs[active].style.setProperty('--progress', progress);
  }
  if (turn) {
    const p = turn.progress;
    const fade = ease(Math.abs(p - 0.5) / 0.26);
    captions.style.opacity = fade;
    captions.style.transform = 'translateY(' + (p < 0.5 ? -1 : 1) * (1 - fade) * 9 + 'px)';
    if (!hasStage()) poster.style.opacity = fade;
  } else if (captions.style.opacity) {
    captions.style.opacity = captions.style.transform = poster.style.opacity = '';
  }
}

function arrive(to, time) {
  current = to;
  seconds = time;
  yaw = tilt = 0;
  turn = null;
}
function startTurn(to, direction, auto = false) {
  captions.setAttribute('aria-live', auto ? 'off' : 'polite');
  const nextTime = playing ? 0 : preview;
  if (!auto && reduced.matches) {
    arrive(to, nextTime);
    return;
  }
  turn = {
    to,
    direction,
    nextTime,
    auto,
    progress: 0,
    forced: !auto,
    duration: auto ? timing.duration - timing.handoff : hasStage() ? 0.94 : 0.45,
  };
  warm(to, 'model');
}
function restart() {
  const index = shown;
  const once = reduced.matches && (!playing || playOnce);
  play(true);
  playOnce = once;
  queued = null;
  if (reduced.matches || (!turn && seconds < 0.25)) arrive(index, 0);
  else if (turn) {
    turn.forced = true;
    turn.duration = 0.29;
    turn.nextTime = 0;
    if (index !== turn.to) queued = { to: index, direction: 1 };
  } else startTurn(index, 1);
}
function select(index, dir) {
  if (!home) return;
  const to = wrap(index);
  if (to === shown && !turn) {
    restart();
    return;
  }
  const direction = dir || (wrap(to - selected()) <= ids.length / 2 ? 1 : -1);
  if (turn) {
    // Preserve the current push-in when a second command arrives. Only the
    // latest pending destination is needed, even after a long key repeat.
    queued = to === turn.to ? null : { to, direction };
    turn.duration = 0.27;
    turn.forced = true;
    turn.auto = false;
    if (!playing) turn.nextTime = preview;
  } else startTurn(to, direction);
  request();
}

function advance(dt) {
  if (drag) return;
  if (!turn && playing) {
    seconds += dt;
    if (seconds >= timing.handoff) {
      const excess = seconds - timing.handoff;
      seconds = timing.handoff;
      if (playOnce) play(false);
      else if (!reading()) startTurn(wrap(current + 1), 1, true);
      dt = excess;
    }
  }
  if (!turn || (!playing && !turn.forced)) return;
  turn.progress = Math.min(1, turn.progress + dt / turn.duration);
  if (turn.auto) seconds = timing.handoff + turn.progress * (timing.duration - timing.handoff);
  if (turn.progress === 1) {
    arrive(turn.to, turn.nextTime);
    if (queued) {
      startTurn(queued.to, queued.direction);
      queued = null;
    }
  }
}
function draw(now) {
  frame = 0;
  if (!visible || document.hidden) return;
  const elapsed = last ? now - last : 0;
  const busy = turn || seconds < 1.5 || (seconds >= timing.pull && seconds <= timing.action);
  const fps = !hasStage() ? 20 : busy ? 60 : 45;
  if (last && playing && !drag && elapsed < 1000 / fps - 0.5) {
    request();
    return;
  }
  // Keep the full close-up on screen if a large scene is still in flight.
  // The asset's ready callback wakes us without a polling loop.
  let waiting = false;
  if (hasStage()) {
    try {
      if (!stage.available(ids[current], 'model')) {
        last = 0;
        syncText();
        box.classList.remove('ready');
        updatePoster();
        return;
      }
      if (turn) waiting = !stage.available(ids[turn.to], 'model');
      else if (playing && seconds >= timing.pull - 0.15 && seconds < timing.action)
        waiting = !stage.available(ids[current], 'scene');
    } catch (error) {
      stage = null;
      fallback(error);
    }
  }
  last = waiting ? 0 : now;
  if (!waiting) advance(Math.min(0.1, elapsed / 1000));
  syncText();
  if (hasStage()) {
    try {
      stage.draw(ids[current], seconds, {
        yaw,
        tilt,
        transition: turn?.progress ?? 0,
        direction: turn?.direction,
        next: ids[turn?.to ?? current],
        nextTime: turn?.nextTime,
      });
      box.classList.add('ready');
      if (playing && !turn) {
        warm(current, 'scene');
        if (home && seconds > 1.45) warm(wrap(current + 1), 'model');
        if (home && seconds > 4.6) warm(wrap(current + 1), 'scene');
      }
    } catch (error) {
      stage = null;
      fallback(error);
    }
  }
  const held = waiting || (!turn && seconds >= timing.handoff && reading());
  if (!drag && !held && (playing || turn?.forced) && (hasStage() || home)) request();
}
function resize() {
  if (hasStage()) stage.resize(viewport.clientWidth, viewport.clientHeight);
  reveal(
    tabs.find((tab) => tab.hasAttribute('aria-current')),
    false,
  );
  request();
}

function keys(e) {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (e.target === canvas && e.key === 'Enter') restart();
  else if (e.target === canvas && e.key === ' ') play(!playing);
  else if (home) {
    const tab = tabs.indexOf(e.target);
    if (e.key === ' ' && tab !== -1) select(tab);
    else if (dir) select((tab === -1 ? selected() : tab) + dir, dir);
    else if (e.key === 'Home' || e.key === 'End') select(e.key === 'Home' ? 0 : ids.length - 1);
    else return;
    if (rail.contains(e.target)) tabs[selected()].focus({ preventScroll: true });
  } else if (dir && rotatable()) yaw += dir * 0.22;
  else if (e.key === 'Home') restart();
  else return;
  e.preventDefault();
  request();
}

pause.addEventListener('click', () => play(!playing));
replay.addEventListener('click', restart);
box.querySelector('.prev')?.addEventListener('click', () => select(selected() - 1, -1));
box.querySelector('.next')?.addEventListener('click', () => select(selected() + 1, 1));
box.addEventListener('keydown', keys);
captions.addEventListener('focusout', request);
if (home) {
  rail.addEventListener('keydown', keys);
  for (const [index, tab] of tabs.entries()) {
    tab.setAttribute('role', 'button');
    tab.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      select(index);
    });
  }
}

// Merely hovering leaves the film running. Only a real press can hold it.
for (const surface of [canvas, poster]) {
  surface.draggable = false;
  surface.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    const swipe = home && (e.pointerType === 'touch' || surface === poster);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw,
      tilt,
      swipe,
      rotate: !swipe && rotatable(),
      moved: false,
    };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (!drag.rotate || !drag.moved) return;
    yaw = drag.yaw + dx * 0.013;
    tilt = Math.max(-0.26, Math.min(0.26, drag.tilt + dy * 0.004));
    request();
  });
  surface.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    const dx = drag.x - e.clientX,
      dy = drag.y - e.clientY;
    if (drag.swipe && Math.abs(dx) > Math.max(34, Math.abs(dy) * 1.3)) {
      select(selected() + Math.sign(dx), Math.sign(dx));
    } else if (!drag.moved && Math.hypot(dx, dy) <= 5) restart();
  });
  surface.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) {
      drag = null;
      last = 0;
      request();
    }
  });
}
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  lost = true;
  fallback();
  request();
});
canvas.addEventListener('webglcontextrestored', () => {
  lost = false;
  canvas.tabIndex = 0;
  poster.tabIndex = -1;
  poster.style.opacity = '';
  pause.hidden = false;
  prepared.clear();
  resize();
});
document.addEventListener('visibilitychange', () => {
  last = 0;
  request();
});
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  last = 0;
  request();
}).observe(box);
new ResizeObserver(resize).observe(viewport);
reduced.addEventListener('change', () => {
  if (reduced.matches) {
    queued = null;
    arrive(shown, preview);
  }
  play(!reduced.matches);
});
try {
  stage = makeStage(canvas, request);
  if (stage) canvas.tabIndex = 0;
  else fallback();
} catch (error) {
  fallback(error);
}
const initial = Number(box.dataset.initial) || 0;
const switchView = box.querySelector('.switch-view');
if (initial > 0 && initial < slides.length) arrive(initial, playing ? 0 : preview);
label(current);
resize();
play(playing);
const lab = document.querySelector('#lidar');
if (lab) initLab(lab);
const study = document.querySelector('[data-study]');
if (study) initStudy(study);
