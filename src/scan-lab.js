// The lab holds the completed reconstruction until the visitor chooses to replay.
// Rendering stops whenever the view is stationary or the section leaves the screen.
import * as T from 'three';
import { apartmentScan } from './lidar.js';
import { lightRig } from './studio.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function initLab(panel) {
  const find = (selector) => panel.querySelector(selector);
  const canvas = find('canvas'),
    image = find('img'),
    frame = find('.scan-stage');
  const toggle = find('.scan-controls button'),
    slider = find('.scan-controls input');
  const bandControl = find('.scan-height'),
    elevation = bandControl.querySelector('input');
  const heightLabel = bandControl.querySelector('span');
  const clock = find('.scan-clock'),
    count = find('.scan-size');
  const modes = [...panel.querySelectorAll('.scan-choice button')];
  const max = Number(slider.max);
  const filmLink = find('.scan-film'),
    dialog = find('dialog'),
    movie = find('video');
  if (typeof dialog.showModal === 'function') {
    filmLink.setAttribute('aria-haspopup', 'dialog');
    filmLink.addEventListener('click', (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      if (playing) play(false);
      if (!movie.hasAttribute('src')) movie.src = filmLink.href;
      dialog.showModal();
      movie.currentTime = 0;
      movie.play().catch(() => {}); // Native controls remain available.
    });
    dialog.querySelector('button').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => movie.pause());
  }
  function adjustHeight() {
    const reading = (Number(elevation.value) / 10).toFixed(1) + ' cm';
    heightLabel.textContent = reading;
    elevation.setAttribute('aria-valuetext', reading);
    elevation.style.setProperty(
      '--fill',
      ((elevation.value - elevation.min) / (elevation.max - elevation.min)) * 100 + '%',
    );
    schedule();
  }
  let active = false,
    started = false,
    drag = null,
    running = false,
    playing = false,
    previous = 0;
  let slice = false,
    zoom = 1,
    yaw = -0.301,
    pitch = 0.485,
    now = max;
  let renderer, camera, scene, room, map, width, height;
  let request = 0;
  function schedule() {
    if (!request && running && !document.hidden) request = requestAnimationFrame(render);
  }
  function resize() {
    if (!running) return;
    width = frame.clientWidth;
    height = frame.clientHeight;
    if (!width || !height) return;
    cancelAnimationFrame(request);
    request = 0;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2.25));
    renderer.setSize(width, height, false);
    schedule();
  }
  function render(timestamp) {
    request = 0;
    if (document.hidden || !running || !height || !width) return;
    if (playing) {
      if (previous) now = Math.min(max, now + Math.min(80, timestamp - previous));
      previous = timestamp;
      if (now === max) play(false);
    }
    const extent = slice
      ? 5.6 * Math.sin(pitch)
      : 2.62 * Math.cos(pitch) +
        Math.sin(pitch) * (5.6 * Math.abs(Math.cos(yaw)) + 7.6 * Math.abs(Math.sin(yaw)));
    const span =
      Math.max(slice ? 6.26 : 7.19, extent + 0.27, ((slice ? 8.22 : 9.68) * height) / width) / zoom;
    camera.left = ((-span * width) / height) * 0.5;
    camera.right = -camera.left;
    camera.top = span * 0.5;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    room.rotation.set(pitch, yaw, 0, 'XYZ');
    map.rig.position.y = slice ? -Number(elevation.value) / 1000 : -1.24;
    const progress = now / max;
    const result = map.pose(progress, { slice, elevation: Number(elevation.value) / 1000 });
    renderer.render(scene, camera);
    slider.value = String(Math.round(now));
    slider.style.setProperty('--fill', (progress * 100).toFixed(2) + '%');
    const seconds = (now / 1000).toFixed(2);
    slider.setAttribute('aria-valuetext', seconds + ' seconds');
    count.textContent = result.count.toLocaleString('en-US') + ' points';
    clock.textContent = seconds + ' s';
    if (active && playing) schedule();
  }
  function play(on) {
    playing = on;
    if (playing && now >= max) now = 0;
    previous = 0;
    const label = playing ? 'Pause scan' : now === max ? 'Replay scan' : 'Play scan';
    toggle.dataset.state = playing ? 'pause' : now === max ? 'replay' : 'play';
    toggle.title = label;
    toggle.setAttribute('aria-label', label);
    schedule();
  }
  function reset() {
    pitch = slice ? Math.PI / 2 : 0.485;
    yaw = slice ? 0 : -0.301;
    zoom = 1;
    schedule();
  }
  function control(action) {
    if (action === 'reset') reset();
    else {
      zoom = clamp(zoom * (action === 'out' ? 1 / 1.25 : 1.25), 0.7, 3.2);
      schedule();
    }
  }
  function select(index) {
    slice = index === 1;
    modes.forEach((el, j) => el.setAttribute('aria-pressed', String(j === index)));
    find('.scan-legend').hidden = slice;
    bandControl.hidden = !slice;
    if (slice) adjustHeight();
    find('.scan-explain').textContent = slice
      ? 'Drag the height slider to move a 6 cm band through the room. A gap can mean the laser never reached a surface.'
      : 'Color shows height. The robot combines rays at different angles using its known position and orientation.';
    reset();
  }
  function fallback(e) {
    running = false;
    if (e) console.warn('Showing the rendered apartment scan.', e);
    for (const node of panel.querySelectorAll('.scan-tools,.scan-choice,.scan-controls,canvas'))
      node.hidden = true;
    image.hidden = false;
    bandControl.hidden = true;
    find('.scan-legend').hidden = false;
    find('.scan-explain').textContent =
      'Colors show height above the floor. Open the PLY file in a point cloud viewer to examine the simulated returns.';
  }
  async function start() {
    const options = { alpha: true, antialias: true, powerPreference: 'low-power' };
    const context = canvas.getContext('webgl2', options);
    if (!context) return fallback();
    renderer = new T.WebGLRenderer({ canvas, context, ...options });
    scene = lightRig(new T.Scene());
    room = new T.Group();
    scene.add(room);
    camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 90);
    camera.position.z = 23;
    map = apartmentScan(room);
    await map.ready;
    const guide = new T.GridHelper(8, 16, 0x295073, 0x1a3852);
    guide.scale.z = 0.75;
    guide.position.y = -0.033;
    guide.material.transparent = true;
    guide.material.opacity = 0.53;
    map.rig.add(guide);
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      fallback();
    });
    canvas.addEventListener('webglcontextrestored', reveal);
    function reveal() {
      for (const node of panel.querySelectorAll('.scan-tools,.scan-choice,.scan-controls,canvas'))
        node.hidden = false;
      image.hidden = true;
      running = true;
      select(slice ? 1 : 0);
      resize();
      play(false);
    }
    new ResizeObserver(resize).observe(frame);
    reveal();
  }
  toggle.addEventListener('click', () => play(!playing));
  elevation.addEventListener('input', adjustHeight);
  slider.addEventListener('input', () => {
    now = Number(slider.value);
    play(false);
  });
  for (const button of panel.querySelectorAll('[data-view]'))
    button.addEventListener('click', () => control(button.dataset.view));
  modes.forEach((el, j) => el.addEventListener('click', () => select(j)));
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    yaw += (event.clientX - drag.x) * 0.009;
    pitch = clamp(pitch + (event.clientY - drag.y) * 0.008, 0.025, Math.PI / 2);
    drag.x = event.clientX;
    drag.y = event.clientY;
    schedule();
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') yaw -= 0.16;
    else if (event.key === 'ArrowRight') yaw += 0.16;
    else if (event.key === 'ArrowDown') pitch = clamp(pitch - 0.12, 0.025, Math.PI / 2);
    else if (event.key === 'ArrowUp') pitch = clamp(pitch + 0.12, 0.025, Math.PI / 2);
    else if (event.key === 'Home') reset();
    else if (['+', '='].includes(event.key)) control('in');
    else if (event.key === '-') control('out');
    else if ([' ', 'Enter'].includes(event.key)) play(!playing);
    else return;
    schedule();
    event.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    previous = 0;
    schedule();
  });
  new IntersectionObserver(
    (entries) => {
      active = entries.at(-1).isIntersecting;
      if (active && !started) {
        started = true;
        start().catch(fallback);
      }
      previous = 0;
      schedule();
    },
    { rootMargin: '100px' },
  ).observe(panel);
}
