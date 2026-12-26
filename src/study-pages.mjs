import { icon } from './icons.mjs';

// Chapter-local frame numbers are zero-based, 24 fps. Posters, cue buttons
// and the linked plots all use this same timebase.
export const studies = {
  mechanical: {
    id: 'vibration', file: 'spin', link: 'Explore the signal', label: 'Vibration · 240 Hz sampling',
    title: 'Inside a spin cycle',
    question: 'As the drum speeds up, how many peaks fit in the same 1.5 seconds?',
    modes: ['Acceleration', 'Position'],
    download: 'spin-cycle.csv',
    caption: 'Both traces come from the same simulated motion. The animation magnifies cabinet movement 2.7×. The plot shows the original values.',
    cues: [['Sensor', 43], ['Spin up', 98], ['Full speed', 131]],
  },
  radio: {
    id: 'posture', file: 'pose', link: 'Track the pose', label: 'Simulated mmWave · 4 m',
    title: 'From echoes to joints',
    question: 'Switch the plot to echoes only. Can you still find the knee as the person squats?',
    modes: ['Echoes only', 'With skeleton'],
    download: 'radar-motion.json',
    caption: 'The dots simulate reflections. The lines and knee angle come from the character’s joints. A pose model would have to infer those joints from echoes.',
    cues: [['Array', 45], ['Across the room', 101], ['Squat', 142]],
  },
  multimodal: {
    id: 'memory', file: 'keys', link: 'Find the keys', label: 'Smart glasses · Visual memory',
    title: '“Where are my keys?”',
    question: 'Replay the search. Which words should the glasses use if someone might have moved the keys?',
    caption: 'The glasses can report the last sighting. A newer observation would be needed to confirm the keys are still there.',
    cues: [['Ask', 47], ['Recall', 101], ['Locate', 144]],
    notes: [
      ['Voice query', 'The microphone picks up “Where are my keys?” The agent looks for a key ring.'],
      ['Visual memory', 'The agent searches saved views and retrieves the most recent clear match.'],
      ['Last seen', 'On the tray by the front door.'],
    ],
  },
};

export function studyPanel(m) {
  const s = studies[m.id];
  if (!s) return '';
  const poster = s.cues[2][1];
  const media = '../assets/' + s.file + '-2027';
  const telemetry = s.modes ? `<div class="study-data" hidden>
      <div class="scan-choice" role="group" aria-label="${s.file === 'spin' ? 'Signal' : 'Radar plot'}">
        ${s.modes.map((label, i) => `<button type="button" aria-pressed="${i === Number(s.file === 'pose')}">${label}</button>`).join('')}
      </div>
      <div class="study-readings"><span></span><b></b></div>
      <canvas role="img" aria-label="Synchronized simulated data"${s.file === 'pose' ? ' tabindex="0" aria-describedby="pose-help"' : ''}></canvas>
      ${s.file === 'pose' ? `<span class="pose-tip" id="pose-help">${icon('rotate')} Drag to rotate <span>or use ← →</span></span>` : ''}
    </div>` : `<div class="study-note">
      ${s.notes.map(([name, body], n) => `<p ${n !== 2 ? 'hidden' : ''}><b>${name}</b>${body}</p>`).join('')}
    </div>`;
  return `<section class="lidar-lab chapter-study" id="${s.id}" data-study="${s.file}" data-poster-frame="${poster}" aria-labelledby="study-${s.id}">
  <div class="scan-copy">
    <div class="scan-kicker">${s.label}</div>
    <h2 id="study-${s.id}">${s.title}</h2>
    <p>${s.question}</p>
    ${telemetry}
    <p class="scan-explain">${s.caption}</p>
    <div class="scan-links">
      ${s.download ? `<a href="../assets/${s.download}" download="${s.download}">${icon('file')} Download ${s.download.split('.')[1].toUpperCase()}</a>` : ''}
      <a href="preview.html?view=cinema&amp;module=${m.id}">${icon('expand')} Full film</a>
    </div>
  </div>
  <div class="scan-viewer">
    <div class="study-screen">
      <video playsinline muted controls preload="none" poster="${media}.webp" src="${media}.mp4" width="960" height="720" aria-label="${m.model}. Instrumental soundtrack."></video>
      <button type="button" class="study-start" hidden>${icon('play')} Play 8s</button>
    </div>
    <div class="scan-controls" hidden>
      <button type="button" data-state="play" aria-label="Play clip">${icon('play')}${icon('pause')}${icon('replay')}</button>
      <input type="range" min="0" max="191" step="1" value="${poster}" aria-label="Clip time">
      <span class="scan-clock"></span>
      <button type="button" class="study-speed" aria-label="Half speed" aria-pressed="false">1×</button>
      <button type="button" class="study-volume" aria-label="Clip music" aria-pressed="false">${icon('silent')}${icon('audible')}</button>
    </div>
    <div class="study-cues" role="group" aria-label="Jump to a scene" hidden>
      ${s.cues.map(([name, frame], j) => `<button type="button" data-frame="${frame}" aria-pressed="${j === 2}"><span>0${j+1}</span> ${name}</button>`).join('')}
    </div>
  </div>
</section>`;
}
