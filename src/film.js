// The continuous Blender shot has seven 192-frame chapters at 24 fps. Read
// the video's actual clock so captions follow seeks, buffering and looping.
const box = document.querySelector('.exhibit');
const film = box.querySelector('video');
const switchView = box.querySelector('.switch-view');
const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const captions = box.querySelector('.captions');
const slides = [...captions.querySelectorAll('.caption')];
const tabs = [...document.querySelectorAll('.rail [data-key]')];
const pick = Math.max(
  0,
  tabs.findIndex((a) => a.dataset.key === params.get('module')),
);
const rate = 24,
  length = 192 / rate;
const pause = box.querySelector('.motion');
const replay = box.querySelector('.explode');
const sound = box.querySelector('.sound');
const cinema = box.querySelector('.cinema');
const track = box.querySelector('.film-track');
const parts = slides.map(() => track.appendChild(document.createElement('i')));
const locked = [];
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
  cinema.focus({ preventScroll: true });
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
  box.classList.remove('film', 'ready');
  captions.style.opacity = '';
  switchView.hidden = !film.dataset.film;
  switchView.textContent = 'Film';
  switchView.title = 'Play the Blender animation';
  switchView.href = 'preview.html';
  box.dataset.initial = String(current < 0 ? pick : current);
  import('./carousel.js');
}
function showFilm() {
  let visible = true,
    wantsPlay = !reduced.matches,
    requested = pick;
  const wrap = (n) => (n + slides.length) % slides.length;
  const counter = box.querySelector('.counter b');
  const rail = document.querySelector('.rail');
  const poster = box.querySelector('.poster');
  box.classList.add('film');
  film.muted = true;
  film.tabIndex = 0;
  function update() {
    const position = film.currentTime / length;
    const index = Math.min(slides.length - 1, Math.floor(position));
    const fraction = position - index;
    if (index !== current) {
      const focused = slides[current]?.contains(document.activeElement);
      current = index;
      const slide = slides[index];
      for (let j = 0; j < slides.length; j++) {
        slides[j].hidden = j !== index;
        if (j === index) tabs[j].setAttribute('aria-current', 'true');
        else tabs[j].removeAttribute('aria-current');
      }
      if (focused) slide.querySelector('a').focus({ preventScroll: true });
      counter.textContent = String(index + 1).padStart(2, '0');
      switchView.href = 'preview.html?view=3d&module=' + slide.dataset.module;
      film.setAttribute(
        'aria-label',
        slide.dataset.label +
          '. ' +
          slide.dataset.model +
          '. ' +
          slide.querySelector('.result').textContent,
      );
    }
    tabs[index].style.setProperty('--progress', reduced.matches && !wantsPlay ? 1 : fraction);
    if (box.classList.contains('expanded')) {
      parts.forEach((part, n) =>
        part.style.setProperty('--position', n < index ? 1 : n === index ? fraction : 0),
      );
    }
    const phase = fraction < 0.45 ? 'sensor' : fraction < 0.708 ? 'action' : 'result';
    if (box.dataset.phase !== phase) box.dataset.phase = phase;
    const entering = index === 0 && fraction < 0.5 ? 1 : fraction * 14;
    captions.style.opacity =
      wantsPlay && !reduced.matches ? Math.min(1, entering, (1 - fraction) * 14) : 1;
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
    if (!run) film.pause();
    else if (film.paused)
      film.play().catch((e) => {
        if (e.name === 'NotAllowedError') {
          wantsPlay = false;
          sync();
        } else if (e.name !== 'AbortError' && !controller.signal.aborted) interactive();
      });
    pause.title = wantsPlay ? 'Pause motion' : 'Play motion';
    pause.setAttribute('aria-label', pause.title);
    box.classList.toggle('paused', !wantsPlay);
    if (!wantsPlay) captions.style.opacity = 1;
  }
  function select(id, play = wantsPlay) {
    const index = wrap(id);
    requested = index;
    wantsPlay = play;
    if (film.readyState < 1) return;
    film.currentTime = index * length + (play ? (index === 0 ? 0 : 0.26) : 2.25);
    update();
    sync();
  }
  const toggle = () => {
    wantsPlay = !wantsPlay;
    sync();
  };
  function reflectSound() {
    sound.setAttribute('aria-pressed', String(!film.muted));
    sound.title = film.muted ? 'Turn on music' : 'Mute music';
  }
  listen(sound, 'click', () => {
    film.muted = !film.muted;
    reflectSound();
    if (!film.muted && !wantsPlay) {
      wantsPlay = true;
      sync();
    }
  });
  listen(film, 'volumechange', reflectSound);
  listen(cinema, 'click', () => {
    setCinema(!box.classList.contains('expanded'));
    update();
  });
  listen(document, 'keydown', (e) => {
    if (e.key === 'Escape' && box.classList.contains('expanded')) setCinema(false);
  });
  listen(pause, 'click', toggle);
  listen(replay, 'click', () => select(current, true));
  listen(box.querySelector('.prev'), 'click', () => select(current - 1));
  listen(box.querySelector('.next'), 'click', () => select(current + 1));
  for (const [j, tab] of tabs.entries()) {
    tab.setAttribute('role', 'button');
    listen(tab, 'click', (e) => {
      if (e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.button) return;
      e.preventDefault();
      select(j);
    });
  }
  function keys(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const tab = tabs.indexOf(e.target);
    const j = tab < 0 ? current : tab;
    if (e.key === 'm' || e.key === 'M') sound.click();
    else if (e.key === 'ArrowLeft') select(j - 1);
    else if (e.key === 'ArrowRight') select(j + 1);
    else if (e.key === 'Home') select(0);
    else if (e.key === 'End') select(slides.length - 1);
    else if (e.key === ' ' && tab >= 0) select(tab);
    else if (e.target === film && e.key === ' ') toggle();
    else if (e.target === film && e.key === 'Enter') select(current, true);
    else return;
    e.preventDefault();
    if (tab >= 0) tabs[requested].focus({ preventScroll: true });
  }
  listen(rail, 'keydown', keys);
  listen(box, 'keydown', keys);
  let start;
  listen(film, 'pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    start = e.clientX;
    film.setPointerCapture(e.pointerId);
  });
  listen(film, 'pointerup', (e) => {
    if (start == null || !e.isPrimary) return;
    const dx = start - e.clientX;
    if (Math.abs(dx) > 32) select(current + Math.sign(dx));
    else toggle();
    start = null;
  });
  listen(film, 'pointercancel', () => {
    start = null;
  });
  listen(film, 'error', interactive);
  listen(film, 'loadedmetadata', () => {
    if (!Number.isFinite(film.duration) || Math.abs(film.duration - length * slides.length) > 0.1)
      return interactive();
    select(requested);
  });
  listen(film, 'loadeddata', () => {
    film.hidden = false;
    poster.hidden = true;
    box.classList.add('ready');
    if (params.get('view') === 'cinema') setCinema(true);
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
    if (e.target.matches(':focus-visible')) {
      wantsPlay = false;
      sync();
    }
  });
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  });
  observer.observe(box);
  film.preload = 'auto';
  film.src = film.dataset.film;
  update();
  sync();
}
if (!film.dataset.film || params.get('view') === '3d' || !film.canPlayType('video/mp4'))
  interactive();
else showFilm();
