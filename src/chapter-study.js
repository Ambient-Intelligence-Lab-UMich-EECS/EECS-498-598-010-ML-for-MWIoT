// This player uses the local Blender timebase, including the three shot changes.
// Both the point positions and the washer trace are direct exports from the film.
const FPS = 24;
const LAST = 191;
const clamp = (x, min, max) => Math.min(Math.max(x, min), max);
const blue = '#68e5ff';
const white = '#f0f7ff';
const yellow = '#ffce28';
const muted = '#a9c6db';

export function readTrace(text) {
  const [header, ...rows] = text.trim().split(/\r?\n/);
  if (header !== 'time_s,drum_rpm,phase_rad,x_mm,y_mm,z_mm,ax_g') throw Error('Unexpected fields');
  return rows.map((line) => line.split(',').map(Number));
}

export function traceEnd(rows, frame) {
  // The motor ramp starts 66 frames into this shot, at t=0 in the 240 Hz CSV.
  const index = Math.round(240 * ((frame - 66) / FPS - rows[0][0]));
  return index < 0 || index >= rows.length ? -1 : index;
}

export function poseAt(data, frame) {
  const absolute = 577 + frame;
  return data.frames[absolute - data.frames[0].frame];
}

function line(c, a, b, color, thickness = 1) {
  c.lineWidth = thickness;
  c.strokeStyle = color;
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.stroke();
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function label(c, text, x, y, align = 'left', color = muted) {
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(text, x, y);
}
function waiting(c, width, height, msg, sensor, rate) {
  const y = height / 2;
  line(c, [0, y], [width, y], '#325678');
  const half = c.measureText(msg).width / 2 + 11;
  c.clearRect(width / 2 - half, y - 10, 2 * half, 20);
  label(c, msg, width / 2, y + 3, 'center');
  return [sensor, rate];
}

function plotTrace(c, w, h, data, frame, position) {
  const index = traceEnd(data, frame);
  if (index < 0)
    return waiting(c, w, h, frame < 66 ? 'Mounting the sensor' : 'Spin cycle complete', 'X axis', '240 Hz');
  const axis = position ? 3 : 6;
  const unit = position ? 'mm' : 'g';
  const limit = position ? 2 : 0.15;
  const y = (v) => (h - 13) / 2 - (v / limit) * (h - 32) / 2;
  const x = (i) => w - 7 + ((w - 50) * (i - index)) / 360;
  for (let n = 0; n <= 6; n++) {
    const at = x(index - 60 * n);
    line(c, [at, y(limit)], [at, y(-limit)], '#1b3a58');
  }
  for (const value of [limit, 0, -limit]) {
    line(c, [43, y(value)], [w - 7, y(value)], value ? '#29455f' : '#3d657e');
    label(c, value > 0 ? '+' + value : String(value), 35, y(value) + 3, 'right');
  }
  label(c, '−1.5 s', 42, h - 2);
  label(c, 'Now', w - 7, h - 2, 'right');
  c.beginPath();
  for (let i = Math.max(0, index - 360); i <= index; i++) c.lineTo(x(i), y(data[i][axis]));
  c.strokeStyle = blue;
  c.lineWidth = 1.8;
  c.stroke();
  const row = data[index];
  dot(c, x(index), y(row[axis]), 3.7, yellow);
  return [Math.round(row[1]) + ' rpm', 'X ' + row[axis].toFixed(position ? 2 : 3) + ' ' + unit];
}

function plotPose(c, w, h, data, frame, skeleton, yaw) {
  const row = poseAt(data, frame);
  if (!row) return waiting(c, w, h, frame < 96 ? 'Waiting for echoes' : 'Track complete', 'mmWave', '4 m');
  // Oblique projection around the standing position. Z is the vertical axis.
  const unit = Math.min((h - 19) / 1.85, w * 0.41);
  const co = Math.cos(yaw), si = Math.sin(yaw);
  const at = ([x, y, z]) => {
    const u = x - data.stand[0];
    const v = y - data.stand[1];
    return [w * 0.46 + (u * co + v * si) * unit, h - 12 - (z + 0.11 * (v * co - u * si)) * unit];
  };
  for (let j = 0; j <= 4; j++) {
    for (const axis of [0, 1]) {
      const a = data.stand.slice();
      a[axis] += j * 0.35 - 0.7;
      a[1 - axis] -= 0.7;
      const b = a.slice();
      b[1 - axis] += 1.4;
      line(c, at(a), at(b), '#204665');
    }
  }
  for (const p of row.detections) {
    const [x, y] = at(p);
    dot(c, x, y, 4, '#15c9fa22');
    dot(c, x, y, 1.8, blue);
  }
  if (skeleton) {
    for (const [from, to] of data.bones)
      line(c, at(row.joints[from]), at(row.joints[to]), white, 1.85);
    for (const point of Object.values(row.joints)) {
      dot(c, ...at(point), 3.4, '#092d4a');
      dot(c, ...at(point), 2.25, yellow);
    }
    const knee = at(row.joints.knee_r);
    line(c, knee, [w * 0.8, knee[1]], yellow, 1);
    label(c, 'Knee', w * 0.8 + 4, knee[1] + 3, 'left', yellow);
  }
  return [row.detections.length + ' echoes', skeleton ? Math.round(row.knee_deg) + '° knee' : '4 m'];
}

async function createPlot(root) {
  const panel = root.querySelector('.study-data');
  if (!panel) return;
  const download = root.querySelector('[download]');
  const isPose = root.dataset.study === 'pose';
  const response = await fetch(download.href);
  if (!response.ok) throw Error('Missing simulation data');
  const data = isPose ? await response.json() : readTrace(await response.text());
  const plot = isPose ? plotPose : plotTrace;
  const canvas = panel.querySelector('canvas');
  const c = canvas.getContext('2d');
  if (!c) return;
  const [a, b] = panel.querySelector('.study-readings').children;
  const modes = [...panel.querySelectorAll('button')];
  const home = 0.862;
  let current, mode = Number(isPose), yaw = home;
  function draw(frame = current) {
    current = frame;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.font = '11px ui-monospace, monospace';
    c.lineJoin = 'round';
    const readings = plot(c, w, h, data, frame, mode, yaw);
    [a.textContent, b.textContent] = readings;
    canvas.setAttribute('aria-label', [modes[mode].textContent, ...readings].join(' '));
  }
  modes.forEach((button, j) => button.addEventListener('click', () => {
    mode = j;
    modes.forEach((el, k) => el.setAttribute('aria-pressed', k === j));
    draw();
  }));
  if (isPose) {
    let origin;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      origin = { x: e.clientX, yaw };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!origin || !canvas.hasPointerCapture(e.pointerId)) return;
      yaw = origin.yaw + (e.clientX - origin.x) * 2 * Math.PI / canvas.clientWidth;
      draw();
    });
    canvas.addEventListener('lostpointercapture', () => { origin = null; });
    canvas.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') yaw += Math.PI / 12;
      else if (e.key === 'ArrowLeft') yaw -= Math.PI / 12;
      else if (e.key === 'Home') yaw = home;
      else return;
      e.preventDefault();
      draw();
    });
  }
  panel.hidden = false;
  new ResizeObserver(() => draw()).observe(canvas);
  return draw;
}

export function initStudy(root) {
  const video = root.querySelector('video');
  const controls = root.querySelector('.scan-controls');
  const play = controls.querySelector('[data-state]');
  const dial = controls.querySelector('input');
  const clock = controls.querySelector('.scan-clock');
  const speed = controls.querySelector('.study-speed');
  const sound = controls.querySelector('.study-volume');
  const intro = root.querySelector('.study-start');
  const cues = root.querySelector('.study-cues');
  const buttons = [...cues.querySelectorAll('button')];
  const notes = [...root.querySelectorAll('.study-note p')];
  let frame = -1, poster = true, pending, plot, loop;
  const initial = Number(root.dataset.posterFrame);
  const positions = root.dataset.study === 'pose' ? [0, 83, 115] :
    root.dataset.study === 'spin' ? [0, 66, 121] : [0, 68, 121];
  function draw(n) {
    if (n === frame) return;
    frame = n;
    const seconds = frame / FPS;
    dial.value = frame;
    dial.style.setProperty('--fill', (100 * frame / LAST) + '%');
    clock.textContent = (frame === LAST ? 8 : seconds).toFixed(2) + ' s';
    dial.setAttribute('aria-valuetext', clock.textContent + ' of 8 seconds');
    const index = n < positions[1] ? 0 : n < positions[2] ? 1 : 2;
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', index === j));
    notes.forEach((p, j) => (p.hidden = j !== index));
    plot?.(n);
  }
  function state() {
    const action = video.ended || (video.paused && !poster && frame === LAST)
      ? 'replay' : video.paused ? 'play' : 'pause';
    play.dataset.state = action;
    play.title = poster ? 'Play from the start' : action[0].toUpperCase() + action.slice(1) + ' clip';
    play.setAttribute('aria-label', play.title);
    intro.hidden = !poster;
  }
  function update() {
    if (poster || pending != null || video.seeking) return;
    draw(video.ended ? LAST : clamp(Math.floor(video.currentTime * FPS + 0.0001), 0, LAST));
  }
  function tick() {
    update();
    if (!video.paused && !video.ended) loop = requestAnimationFrame(tick);
  }
  function seek(n) {
    poster = false;
    video.pause();
    pending = n;
    draw(n);
    if (video.readyState > 0) video.currentTime = (n + 0.25) / FPS;
    else if (video.networkState !== video.NETWORK_LOADING) video.load();
    state();
  }
  function toggle() {
    if (!video.paused) return video.pause();
    if (poster || video.ended || frame === LAST) {
      pending = null;
      poster = false;
      video.currentTime = 0;
      draw(0);
    }
    video.play().catch((e) => {
      if (e.name !== 'AbortError') fallback();
    });
    state();
  }
  function fallback() {
    controls.hidden = intro.hidden = cues.hidden = true;
    video.controls = true;
    if (video.error) {
      const link = document.createElement('a');
      link.href = video.src;
      link.textContent = 'Open the video file';
      root.querySelector('.scan-links').append(link);
    }
  }
  video.controls = false;
  video.muted = true;
  controls.hidden = cues.hidden = false;
  draw(initial);
  state();
  video.addEventListener('error', fallback, { once: true });
  video.addEventListener('loadedmetadata', () => {
    if (pending != null) video.currentTime = (pending + 0.25) / FPS;
  });
  video.addEventListener('seeked', () => {
    pending = null;
    update();
    state();
  });
  video.addEventListener('play', () => {
    cancelAnimationFrame(loop);
    state();
    tick();
  });
  for (const event of ['pause', 'ended'])
    video.addEventListener(event, () => {
      cancelAnimationFrame(loop);
      update();
      state();
    });
  for (const target of [play, intro, video]) target.addEventListener('click', () => {
    if (!video.controls) toggle();
  });
  dial.addEventListener('input', () => seek(dial.valueAsNumber));
  for (const b of buttons) b.addEventListener('click', () => seek(Number(b.dataset.frame)));
  speed.addEventListener('click', () => {
    video.playbackRate = video.playbackRate === 1 ? 0.5 : 1;
    speed.setAttribute('aria-pressed', video.playbackRate === 0.5);
    speed.textContent = video.playbackRate + '×';
  });
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    sound.setAttribute('aria-pressed', !video.muted);
    sound.title = video.muted ? 'Turn music on' : 'Mute music';
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) video.pause();
  });
  const viewport = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) video.pause();
  });
  viewport.observe(root);
  const data = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    data.disconnect();
    createPlot(root).then((fn) => {
      plot = fn;
      plot?.(frame);
    }).catch(() => {
      root.querySelector('.scan-explain').textContent = 'The plot could not load. Download the data below or replay the clip.';
    });
  }, { rootMargin: '400px' });
  data.observe(root);
}
