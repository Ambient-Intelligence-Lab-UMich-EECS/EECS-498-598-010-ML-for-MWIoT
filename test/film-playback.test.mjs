import test from 'node:test';
import assert from 'node:assert/strict';
import { playback, sourceFor } from '../src/film-playback.js';

const settle = () => new Promise((resolve) => setImmediate(resolve));

function browser(...outcomes) {
  const calls = [];
  const video = {
    paused: true,
    muted: true,
    currentTime: 16.25,
    play() {
      calls.push(this.muted ? 'silent' : 'sound');
      const result = outcomes.shift();
      if (typeof result === 'string') return Promise.reject({ name: result });
      if (result) return result;
      this.paused = false;
      return Promise.resolve();
    },
    pause() {
      this.paused = true;
    },
  };
  const state = playback(video, {
    reflect: () => calls.push(video.muted ? 'off' : 'on'),
    blocked: () => calls.push('show play'),
    error: () => calls.push('fallback 3D'),
  });
  return { state, video, calls };
}

test('Autoplay requests sound first and uses one media clock', async () => {
  const { state, video, calls } = browser();
  state.sync(true);
  state.sync(true);
  await settle();
  assert.deepEqual(calls, ['sound']);
  assert.equal(state.needsGesture(), false);
  assert.equal(video.muted, false);
  assert.equal(video.paused, false);
});

test('If a browser refuses sound, retry quietly at the same timestamp and allow a user start', async () => {
  const { state, video, calls } = browser('NotAllowedError');
  state.sync(true);
  await settle();
  assert.deepEqual(calls, ['sound', 'off', 'silent']);
  assert.equal(video.currentTime, 16.25);
  assert.equal(video.muted, true);
  assert.equal(video.paused, false);
  assert.equal(state.needsGesture(), true);
  assert.equal(state.userStart(), true);
  assert.equal(video.muted, false);
  assert.equal(state.needsGesture(), false);
  assert.equal(state.userStart(), false);
  assert.equal(video.paused, false);
  assert.equal(video.currentTime, 16.25);
  assert.equal(calls.at(-1), 'on');
});

test('A single tap or module selection restores audio after a policy refusal, including during buffering', async () => {
  let finish;
  const pending = new Promise((resolve) => { finish = resolve; });
  const { state, video, calls } = browser('NotAllowedError', pending);
  state.sync(true);
  await settle();
  assert.equal(state.needsGesture(), true);
  assert.equal(state.userStart(), true);
  state.sync(true);
  finish();
  await settle();
  assert.equal(state.needsGesture(), false);
  assert.equal(video.paused, false);
  assert.equal(video.muted, false);
  assert.deepEqual(calls, ['sound', 'off', 'silent', 'on', 'sound']);
});

test('A deliberate mute survives pause, restart, expanded view, and backgrounding', async () => {
  const { state, video, calls } = browser();
  state.sync(true);
  await settle();
  state.sound(false);
  state.sync(false);
  assert.equal(state.needsGesture(), false);
  assert.equal(state.userStart(), false);
  state.sync(true);
  await settle();
  assert.deepEqual(calls, ['sound', 'off', 'silent']);
  assert.equal(video.muted, true);
});

test('On a complete autoplay refusal the manual play control stays available', async () => {
  const { state, calls, video } = browser('NotAllowedError', 'NotAllowedError');
  state.sync(true);
  await settle();
  assert.deepEqual(calls, ['sound', 'off', 'silent', 'show play']);
  assert.equal(video.paused, true);
  state.userStart();
  state.sync(true);
  await settle();
  assert.equal(video.paused, false);
  assert.equal(video.muted, false);
  assert.deepEqual(calls.slice(-2), ['on', 'sound']);
});

test('A manual replay can restore policy-muted sound but keeps the viewer’s own mute', async () => {
  const { state, calls, video } = browser('NotAllowedError');
  state.sync(true);
  await settle();
  assert.equal(video.muted, true);
  state.sync(false);
  state.userStart();
  state.sync(true);
  await settle();
  assert.equal(video.muted, false);
  state.sound(false);
  state.sync(false);
  state.userStart();
  state.sync(true);
  await settle();
  assert.equal(video.muted, true);
  assert.deepEqual(calls, ['sound', 'off', 'silent', 'on', 'sound', 'off', 'silent']);
});

test('A pause or a later gesture wins over a delayed browser refusal', async () => {
  let decline;
  const request = new Promise((_, reject) => { decline = reject; });
  const { state, video, calls } = browser(request);
  state.sync(true);
  state.sync(false);
  decline({ name: 'NotAllowedError' });
  await settle();
  assert.deepEqual(calls, ['sound']);
  assert.equal(video.paused, true);
  assert.equal(video.muted, false);
});

test('Media errors use the interactive fallback without replaying corrupt video', async () => {
  const { state, calls } = browser('NotSupportedError');
  state.sync(true);
  await settle();
  assert.deepEqual(calls, ['sound', 'fallback 3D']);
});


test('Small or data-saving clients start with a single, lighter stream', () => {
  const inputs = { film: 'regular.mp4', compact: 'mobile.mp4' };
  assert.equal(sourceFor(inputs, 390), inputs.compact);
  assert.equal(sourceFor(inputs, 540), inputs.compact);
  assert.equal(sourceFor(inputs, 541), inputs.film);
  assert.equal(sourceFor(inputs, 1280, { saveData: true }), inputs.compact);
  assert.equal(sourceFor(inputs, 960, { effectiveType: '3g' }), inputs.compact);
  assert.equal(sourceFor({ film: 'only.mp4' }, 375), 'only.mp4');
});
