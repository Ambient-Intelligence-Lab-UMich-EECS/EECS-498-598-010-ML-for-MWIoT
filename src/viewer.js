import { WebGLRenderer, Scene, OrthographicCamera } from 'three';
import { makeInstrument } from './instrument.js';

const sceneBox = document.querySelector('.stage');
const view = document.body.dataset.page;
const home = view === 'schedule';
const pause = sceneBox.querySelector('.pause');
const assembly = sceneBox.querySelector('.assembly');
const canvas = sceneBox.querySelector('canvas');
const needle = sceneBox.querySelector('.needle');
const readout = sceneBox.querySelector('.yaw');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const control = (el, text) => {
  el.setAttribute('aria-label', text);
  el.title = text;
};

function start() {
  const options = { alpha: true, antialias: true, powerPreference: 'low-power' };
  const context = canvas.getContext('webgl2', options);
  if (!context) return;
  const renderer = new WebGLRenderer({ canvas, context, ...options });
  const scene = new Scene();
  const camera = new OrthographicCamera(-3, 3, 3, -3, 0.1, 50);
  camera.position.z = 10;
  const { root, pose } = makeInstrument(view);
  scene.add(root);
  canvas.tabIndex = 0;
  const initialYaw = -Math.PI / 4;
  const initialTilt = home ? 0.465 : 0.64;
  let visible = true,
    running = !reduced.matches,
    exploded = true;
  let drag = null,
    offset = 0,
    pitch = 0,
    yaw = initialYaw,
    tilt = initialTilt;
  let target = 1,
    gap = 1,
    frame = null,
    last = 0,
    time = 0;
  let lastDegrees;
  function showYaw() {
    const rotation = yaw * 180 / Math.PI;
    needle.setAttribute('transform', `rotate(${rotation.toFixed(2)})`);
    const degrees = Math.round(rotation);
    if (lastDegrees === degrees) return;
    lastDegrees = degrees;
    const angle = ((degrees % 360 + 540) % 360) - 180;
    readout.textContent = `YAW  ${angle < 0 ? '−' : '+'}${String(Math.abs(angle)).padStart(3, '0')}°`;
  }
  function request() {
    if (visible && !document.hidden && frame === null) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = null;
    if (!visible || document.hidden) return;
    const elapsed = now - last;
    if (running && !drag && elapsed < 1000 / 45) {
      request();
      return;
    }
    last = now;
    if (running && !drag) time += Math.min(0.05, elapsed / 1000);
    const goal = initialYaw + offset + 0.15 * Math.sin(time * 0.55);
    const angle = initialTilt + pitch + 0.032 * Math.sin(time * 0.83);
    const k = reduced.matches || drag ? 1 : 0.14;
    yaw += (goal - yaw) * k;
    tilt += (angle - tilt) * k;
    gap += (target - gap) * (reduced.matches ? 1 : 0.1);
    pose(time, yaw, tilt, gap);
    if (needle) showYaw();
    renderer.render(scene, camera);
    sceneBox.classList.add('ready');
    if (
      (running && !drag) ||
      Math.abs(gap - target) + Math.abs(yaw - goal) + Math.abs(tilt - angle) > 0.0005
    )
      request();
  }
  function resize() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const aspect = width / height;
    // Keep the watch inside the circular scale even on narrow tablets.
    const h = home
      ? 3.26 / Math.min(1, aspect)
      : Math.max(view === 'syllabus' ? 3.87 : 3.44, 4.33 / aspect) / 2;
    camera.left = -h * aspect;
    camera.right = h * aspect;
    camera.top = h;
    camera.bottom = -h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    request();
  }
  function setPlay(active) {
    running = active;
    control(pause, active ? 'Pause animation' : 'Play animation');
    sceneBox.classList.toggle('paused', !active);
    document.querySelector('.banner').classList.toggle('still', !active);
    request();
  }
  function assemble() {
    exploded = !exploded;
    target = exploded ? 1 : 0;
    control(assembly, exploded ? 'Assemble watch' : 'Separate watch layers');
    assembly.setAttribute('aria-pressed', String(!exploded));
    request();
  }
  pause.addEventListener('click', () => setPlay(!running));
  assembly?.addEventListener('click', assemble);
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, offset, pitch };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return;
    offset = drag.offset + (e.clientX - drag.x) * 0.013;
    pitch = Math.max(
      -0.29,
      Math.min(home ? 0.28 : 0.15, drag.pitch + (e.clientY - drag.y) * 0.004),
    );
    request();
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    request();
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') offset += 0.2;
    else if (e.key === 'ArrowLeft') offset -= 0.2;
    else if (e.key === 'Home') {
      offset = 0;
      pitch = 0;
    } else return;
    e.preventDefault();
    request();
  });
  canvas.addEventListener('dblclick', () => {
    offset = 0;
    pitch = 0;
    request();
  });
  canvas.addEventListener('webglcontextlost', () => {
    visible = false;
    sceneBox.classList.remove('ready');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    visible = true;
    request();
  });
  document.addEventListener('visibilitychange', request);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }).observe(sceneBox);
  new ResizeObserver(resize).observe(sceneBox);
  reduced.addEventListener('change', () => setPlay(!reduced.matches));
  resize();
  setPlay(!reduced.matches);
}
try {
  start();
} catch (err) {
  console.warn('Using the static sensor illustration.', err);
}
