// Read the presentation clock from the media element so captions follow
// buffering, seeks, playback speed changes and the closing-to-opening loop.
import { program, identity } from './film-clock.js';
import { playback, sourceFor } from './film-playback.js';
const box = document.querySelector('.exhibit');
const film = box.querySelector('video');
const switchView = box.querySelector('.switch-view');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const captions = box.querySelector('.captions');
const slides = [...captions.querySelectorAll('.caption')];
const tabs = [...document.querySelectorAll('.rail [data-key]')];
const clock = program(slides.map((s) => s.dataset.module));
const pick = clock.cue(params.get('module') || params.get('part'));
const card = captions.querySelector('.course-identity');
const hear = card.querySelector('.hear-film');
const introLabel = film.getAttribute('aria-label');
const theme = card.querySelector('strong');
const pause = box.querySelector('.motion');
const replay = box.querySelector('.explode');
const sound = box.querySelector('.sound');
const cinema = box.querySelector('.cinema');
const track = box.querySelector('.film-track');
const parts = Array.from({ length: clock.count }, () => track.appendChild(document.createElement('i')));
const locked = [];
const watch = document.querySelector('.watch-film');
let returnFocus = cinema;
function setCinema(on) {
  if (on === box.classList.contains('expanded')) return;
  box.classList.toggle('expanded', on);
  document.documentElement.classList.toggle('watching', on);
  cinema.title = on ? 'Exit expanded view' : 'Expand film';
  cinema.setAttribute('aria-expanded', String(on));
  cinema.setAttribute('aria-label', cinema.title);
  if (on) {
    // Isolate keyboard focus without reparenting the playing video. Reparenting
    // causes a restart or loss of user-activated sound on some mobile browsers.
    for (let node = box; node !== document.body; node = node.parentNode) {
      for (const sibling of node.parentNode.children) {
        if (sibling === node || sibling.inert || !(sibling instanceof HTMLElement)) continue;
        sibling.inert = true;
        locked.push(sibling);
      }
    }
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.removeAttribute('aria-roledescription');
  } else {
    for (const sibling of locked.splice(0)) sibling.inert = false;
    box.removeAttribute('role');
    box.removeAttribute('aria-modal');
    box.setAttribute('aria-roledescription', 'carousel');
  }
  (on ? cinema : returnFocus).focus({ preventScroll: true });
  if (!on) returnFocus = cinema;
}
const controller = new AbortController();
const listen = (item, event, fn) => item.addEventListener(event, fn, { signal: controller.signal });
let observer,
  frame = 0,
  current = -1;
function interactive() {
  setCinema(false);
  controller.abort();
  observer?.disconnect();
  cancelAnimationFrame(frame);
  film.pause();
  film.hidden = true;
  box.querySelector('.poster').hidden = false;
  film.removeAttribute('src');
  film.load();
  box.classList.remove('film', 'ready', 'paused');
  const initialPoster = slides[0].dataset;
  const fallback = box.querySelector('.poster');
  fallback.src = initialPoster.poster;
  fallback.alt = initialPoster.model;
  captions.style.opacity = '';
  switchView.hidden = !film.dataset.film;
  switchView.textContent = 'Film';
  switchView.title = 'Play the Blender animation';
  switchView.href = 'preview.html';
  const module = Math.min(slides.length - 1, Math.max(0, (current < 0 ? pick : current) - 1));
  card.hidden = true;
  delete box.dataset.part;
  slides.forEach((slide, j) => (slide.hidden = j !== 0));
  tabs.forEach((tab, j) => {
    tab.removeAttribute('role');
    if (j === 0) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  });
  box.dataset.initial = String(module);
  import('./carousel.js');
}
function showFilm() {
  let visible = true,
    wantsPlay = !reduced.matches,
    requested = pick;
  const counter = box.querySelector('.counter b');
  const rail = document.querySelector('.rail');
  const poster = box.querySelector('.poster');
  const headline = document.querySelector('.hero-copy .title-sensors');
  let glow = '';
  box.classList.add('film');
  let selected = sourceFor(film.dataset, window.innerWidth, navigator.connection);
  function failed() {
    if (controller.signal.aborted) return;
    if (selected === film.dataset.film) return interactive();
    player.cancel();
    selected = film.dataset.film;
    film.src = selected;
    sync();
  }
  const player = playback(film, {
    reflect: reflectSound,
    blocked() {
      wantsPlay = false;
      sync();
    },
    error: failed,
  });
  controller.signal.addEventListener('abort', player.cancel, { once: true });
  film.tabIndex = 0;
  function update() {
    const { chapter, module, fraction, part } = clock.position(film.currentTime);
    const title = identity(part, fraction);
    if (headline && !reduced.matches && !box.classList.contains('expanded')) {
      const progress = Math.min(1, Math.max(0, (film.currentTime - 0.35) / 1.82));
      const position = (100 * (1 - progress)).toFixed(1) + '%';
      if (position !== glow) {
        glow = position;
        headline.style.setProperty('--title-light', glow);
      }
    }
    if (card.classList.contains('signoff') !== title.signoff) {
      card.classList.toggle('signoff', title.signoff);
      theme.hidden = !title.signoff;
      if (module === null)
        film.setAttribute('aria-label', (title.signoff ? 'Ambient Intelligence. ' : '') + introLabel);
    }
    if (chapter !== current) {
      const focused = captions.contains(document.activeElement);
      current = chapter;
      box.dataset.part = part;
      for (let j = 0; j < slides.length; j++) {
        slides[j].hidden = j !== module;
        if (j === module) tabs[j].setAttribute('aria-current', 'true');
        else tabs[j].removeAttribute('aria-current');
      }
      card.hidden = module !== null;
      const slide = slides[module];
      if (slide) {
        counter.textContent = String(module + 1).padStart(2, '0');
        switchView.href = 'preview.html?view=3d&module=' + slide.dataset.module;
        film.setAttribute('aria-label', [
          slide.dataset.label, slide.dataset.model, slide.querySelector('.result').textContent,
        ].join('. '));
      } else {
        switchView.href = 'preview.html?view=3d';
        film.setAttribute('aria-label', (title.signoff ? 'Ambient Intelligence. ' : '') + introLabel);
      }
      if (focused) (slide?.querySelector('a') || film).focus({ preventScroll: true });
    }
    if (module !== null)
      tabs[module].style.setProperty('--progress', reduced.matches && !wantsPlay ? 1 : fraction);
    if (box.classList.contains('expanded')) {
      parts.forEach((part, n) =>
        part.style.setProperty('--position', n < chapter ? 1 : n === chapter ? fraction : 0),
      );
    }
    const phase = fraction < 0.45 ? 'sensor' : fraction < 0.708 ? 'action' : 'result';
    if (box.dataset.phase !== phase) box.dataset.phase = phase;
    // The first and last course titles meet at an identical pose. Never
    // fade across this seam, including during the first paint on mobile.
    const a = part === 'opening' ? 1 : fraction * 14;
    const b = part === 'closing' ? 1 : (1 - fraction) * 14;
    const opacity = Math.min(a, b, title.opacity);
    captions.style.opacity =
      wantsPlay && !reduced.matches ? opacity * opacity * (3 - 2 * opacity) : 1;
  }
  function tick() {
    frame = 0;
    if (!film.paused && !document.hidden && visible) {
      update();
      frame = requestAnimationFrame(tick);
    }
  }
  function sync() {
    const run = visible && !document.hidden && wantsPlay;
    player.sync(run);
    pause.title = wantsPlay ? 'Pause motion' : 'Play motion';
    pause.setAttribute('aria-label', pause.title);
    box.classList.toggle('paused', !wantsPlay);
    if (!wantsPlay) captions.style.opacity = 1;
  }
  function select(id, play = wantsPlay) {
    const index = clock.wrap(id);
    requested = index;
    wantsPlay = play;
    if (film.readyState < 1) return sync();
    film.currentTime = clock.at(index, play);
    update();
    sync();
  }
  const toggle = () => {
    wantsPlay = !wantsPlay;
    if (wantsPlay) player.userStart();
    sync();
  };
  const replayChapter = () => {
    player.userStart();
    select(current, true);
  };
  // Keep automatic seeks (loadedmetadata) separate from a viewer's gesture.
  function choose(chapter) {
    if (wantsPlay) player.userStart();
    select(chapter);
  }
  function acceptMusic() {
    if (!player.userStart()) return false;
    wantsPlay = true;
    sync();
    return true;
  }
  function reflectSound() {
    const ask = player.needsGesture();
    sound.classList.toggle('needs-gesture', ask);
    sound.setAttribute('aria-label', ask ? 'Unmute background music' : 'Background music');
    film.title = ask ? 'Click for sound' : 'Play or pause';
    hear.hidden = !film.muted;
    sound.setAttribute('aria-pressed', String(!film.muted));
    sound.title = film.muted ? 'Turn on music' : 'Mute music';
  }
  listen(hear, 'click', () => {
    film.focus({ preventScroll: true });
    player.sound(true);
    select(0, true);
  });
  listen(sound, 'click', () => {
    player.sound(film.muted);
    if (!film.muted) wantsPlay = true;
    sync();
  });
  listen(film, 'volumechange', reflectSound);
  if (watch) {
    listen(watch, 'click', (event) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      returnFocus = watch;
      setCinema(true);
      visible = true;
      player.userStart();
      select(0, true);
    });
  }
  listen(cinema, 'click', () => {
    if (wantsPlay) acceptMusic();
    setCinema(!box.classList.contains('expanded'));
    update();
  });
  listen(document, 'keydown', (e) => {
    if (e.key === 'Escape' && box.classList.contains('expanded')) setCinema(false);
  });
  listen(pause, 'click', toggle);
  listen(replay, 'click', replayChapter);
  listen(box.querySelector('.prev'), 'click', () => choose(current - 1));
  listen(box.querySelector('.next'), 'click', () => choose(current + 1));
  for (const [j, tab] of tabs.entries()) {
    tab.setAttribute('role', 'button');
    listen(tab, 'click', (e) => {
      if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.button) return;
      e.preventDefault();
      choose(j + 1);
    });
  }
  function keys(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || (e.repeat && e.key.toLowerCase() === 'm')) return;
    const tab = tabs.indexOf(e.target);
    const j = tab < 0 ? current : tab + 1;
    const move = (chapter) => {
      if (tab < 0) choose(chapter);
      else choose(((chapter - 1 + tabs.length) % tabs.length) + 1);
    };
    if (e.key === 'm' || e.key === 'M') sound.click();
    else if (e.key === 'ArrowLeft') move(j - 1);
    else if (e.key === 'ArrowRight') move(j + 1);
    else if (e.key === 'Home') choose(tab < 0 ? 0 : 1);
    else if (e.key === 'End') choose(tab < 0 ? clock.count - 1 : slides.length);
    else if (e.key === ' ' && tab >= 0) choose(tab + 1);
    else if (e.target === film && e.key === ' ') toggle();
    else if (e.target === film && e.key === 'Enter') replayChapter();
    else return;
    e.preventDefault();
    if (tab >= 0 && e.key.toLowerCase() !== 'm') tabs[requested - 1]?.focus({ preventScroll: true });
  }
  listen(rail, 'keydown', keys);
  listen(box, 'keydown', keys);
  listen(document, 'keydown', (event) => {
    if (event.defaultPrevented || event.key.toLowerCase() !== 'm' || event.repeat) return;
    if (event.target.isContentEditable || event.target.closest('input, textarea, select')) return;
    if (visible) keys(event);
  });
  let start, swiped = false;
  listen(film, 'pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    swiped = false;
    start = e.clientX;
    film.setPointerCapture(e.pointerId);
  });
  listen(film, 'pointerup', (e) => {
    if (start == null || !e.isPrimary) return;
    const dx = start - e.clientX;
    swiped = Math.abs(dx) > 32;
    if (swiped) choose(current + Math.sign(dx));
    start = null;
  });
  listen(film, 'click', () => {
    if (!swiped && !acceptMusic()) toggle();
    swiped = false;
  });
  listen(poster, 'click', acceptMusic);
  listen(film, 'pointercancel', () => {
    start = null;
    swiped = false;
  });
  listen(film, 'error', failed);
  listen(film, 'loadedmetadata', () => {
    if (!Number.isFinite(film.duration) || Math.abs(film.duration - clock.duration) > 0.1)
      return failed();
    select(requested);
  });
  listen(film, 'loadeddata', () => {
    film.hidden = false;
    poster.hidden = true;
    box.classList.add('ready');
    if (box.classList.contains('expanded') && document.activeElement === document.body)
      cinema.focus({ preventScroll: true });
    update();
  });
  listen(film, 'playing', () => {
    if (!frame) tick();
  });
  listen(film, 'seeked', update);
  listen(film, 'pause', update);
  listen(reduced, 'change', () => {
    wantsPlay = !reduced.matches;
    sync();
  });
  listen(document, 'visibilitychange', sync);
  listen(captions, 'focusin', (e) => {
    if (e.target !== hear && e.target.matches(':focus-visible')) {
      wantsPlay = false;
      sync();
    }
  });
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(box);
  reflectSound();
  // A direct presentation link should paint the title on the first frame,
  // even while the browser is still waiting for the first range request.
  if (params.get('view') === 'cinema') setCinema(true);
  const bounds = box.getBoundingClientRect();
  visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
  film.preload = visible && wantsPlay ? 'auto' : 'metadata';
  film.src = selected;
  update();
  sync();
}
if (!film.dataset.film || params.get('view') === '3d' || !film.canPlayType('video/mp4'))
  interactive();
else showFilm();
