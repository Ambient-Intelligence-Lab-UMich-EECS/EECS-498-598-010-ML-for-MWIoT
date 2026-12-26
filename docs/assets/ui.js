const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const menu = $('.nav-toggle');
const terms = $('details.terms');
const moduleMenu = $('.module-menu');

// Keep each word intact for wrapping and expose the complete title to
// screen readers. The text remains selectable during the animation.
const title = $('.hero-copy h1');
if (
  title &&
  !document.querySelector('.exhibit video') &&
  matchMedia('(prefers-reduced-motion: no-preference) and (forced-colors: none)').matches
) {
  title.setAttribute('aria-label', title.textContent.trim().replace(/\s+/g, ' '));
  all('.title-line', title).forEach((line, row) => {
    let index = 0;
    const words = line.textContent.split(/(\s+)/).map((word) => {
      if (!word.trim()) return word;
      const group = document.createElement('span');
      group.className = 'title-word';
      for (const letter of word) {
        const glyph = document.createElement('span');
        glyph.textContent = letter;
        glyph.style.setProperty('--delay', row * 175 + index++ * 26 + 'ms');
        group.append(glyph);
      }
      return group;
    });
    line.setAttribute('aria-hidden', 'true');
    line.replaceChildren(...words);
  });
}

function nav(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#main-nav').classList.toggle('open', open);
}
menu.addEventListener('click', () => nav(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', (e) => {
  if (terms && !terms.contains(e.target)) terms.open = false;
  if (!moduleMenu.contains(e.target)) moduleMenu.open = false;
  if (!menu.contains(e.target) && !moduleMenu.contains(e.target)) nav(false);
});

const search = $('.search input');
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (moduleMenu.open) {
      moduleMenu.open = false;
      $('summary', moduleMenu).focus();
      return;
    }
    if (terms?.open) {
      terms.open = false;
      $('summary', terms).focus();
    }
    if (menu.getAttribute('aria-expanded') === 'true') {
      nav(false);
      menu.focus();
    }
  }
  if (e.key === '/' && search && !e.ctrlKey && !e.metaKey && !e.altKey && e.target !== search) {
    e.preventDefault();
    search.focus();
    search.select();
  }
});

if (search) {
  const timetable = $('.timetable');
  const entries = all('[data-keywords]');
  const filters = all('.filters button');
  const normalize = (s) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[’'‑-]/g, '');
  const index = entries.map((el) =>
    normalize(el.textContent + ' ' + el.dataset.keywords).replace(/\s+/g, ' '),
  );
  let type = '';
  function render() {
    const words = normalize(search.value).trim().split(/\s+/);
    let count = 0;
    entries.forEach((item, j) => {
      item.hidden =
        (type && !item.dataset.types.split(' ').includes(type)) ||
        !words.every((w) => index[j].includes(w));
      if (!item.hidden) count++;
    });
    for (const rule of all('.unit'))
      rule.hidden = !entries.some((el) => !el.hidden && el.dataset.owner === rule.dataset.unit);

    if (!timetable)
      for (const h of all('.library h2')) {
        let article = h.nextElementSibling;
        while (article?.matches('article[hidden]')) article = article.nextElementSibling;
        h.hidden = !article?.matches('article');
      }
    $('.empty').hidden = !!count;
    $('[role=status]').textContent =
      count + ' ' + (timetable ? 'event' : 'lecture') + (count === 1 ? '' : 's');
    for (const b of filters) b.setAttribute('aria-pressed', String(b.dataset.type === type));
  }
  for (const b of filters)
    b.addEventListener('click', () => {
      type = b.dataset.type;
      render();
    });
  search.addEventListener('input', render);
  $('.empty button').addEventListener('click', () => {
    type = '';
    search.value = '';
    render();
    search.focus();
  });
  for (const b of all('.materials button')) {
    b.addEventListener('click', () => {
      const expanded = b.getAttribute('aria-expanded') === 'false';
      b.setAttribute('aria-expanded', String(expanded));
      document.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', expanded);
    });
  }
  window.addEventListener('hashchange', () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.hidden && target.matches('[data-keywords],.unit')) {
      type = '';
      search.value = '';
      render();
      target.scrollIntoView();
    }
  });
  window.addEventListener('pageshow', render);
}
const sections = all('.document section');
if (sections.length) {
  const links = all('aside a');
  function highlight() {
    const active =
      sections.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.33).pop() ||
      sections[0];
    for (const a of links) {
      if (a.hash === '#' + active.id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', highlight, { passive: true });
  highlight();
}

// A sampling grid behind the hardware. Draw once per resize. Motion is
// composited in CSS so the background does not keep a JS frame loop alive.
function drawField() {
  const c = $('.wave'),
    w = c.clientWidth,
    h = c.clientHeight;
  const dpr = Math.min(2, devicePixelRatio);
  c.width = w * dpr;
  c.height = h * dpr;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const step = w < 560 ? 5 : 6.8;
  for (let j = 0; j < 44; j++) {
    const z = j / 44;
    for (let x = 0; x < w; x += step) {
      const u = x / w;
      const y =
        h *
        (0.59 +
          0.2 * Math.cos(10 * u - 4.25 + z * 1.64) +
          0.072 * Math.sin(u * 16 + z * 0.81) +
          0.3 * (z - 0.45));
      const fade = Math.sin(z * Math.PI) ** 0.66;
      ctx.fillStyle = 'rgba(59,163,255,' + 0.74 * fade + ')';
      ctx.beginPath();
      ctx.arc(x + z * step * 4.3, y, ((0.69 + 0.62 * z) * step) / 6.8, 0, 6.3);
      ctx.fill();
    }
  }
}
if ($('.wave')) new ResizeObserver(drawField).observe($('.wave'));
