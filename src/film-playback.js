// Start with the score on. If browser policy rejects audio, try the same
// element silently, preserving the chapter, clock, and any buffered data.
// A pause, a view change, or a later user choice invalidates stale requests.
export function playback(media, { reflect, blocked, error }) {
  let generation = 0;
  let pending = false;
  let policyMuted = false;
  media.muted = false;

  function cancel() {
    generation++;
    pending = false;
  }

  function sound(enabled) {
    cancel();
    policyMuted = false;
    media.muted = !enabled;
    reflect();
  }

  function sync(run) {
    if (!run) {
      cancel();
      media.pause();
      return;
    }
    if (pending || !media.paused) return;
    const id = ++generation;
    const audible = !media.muted;
    pending = true;
    media.play().then(
      () => {
        if (generation === id) pending = false;
      },
      (reason) => {
        if (generation !== id) return;
        pending = false;
        if (reason.name === 'AbortError') return;
        if (reason.name !== 'NotAllowedError') return error();
        if (!audible) return blocked();
        policyMuted = true;
        media.muted = true;
        reflect();
        sync(true);
      },
    );
  }

  // A deliberate start can enable audio after an autoplay refusal. Respect
  // a person's mute choice on chapter jumps, replay and full-screen changes.
  function userStart() {
    if (policyMuted) sound(true);
  }

  return { sync, sound, userStart, cancel };
}


// Decide once, before the first request. A phone rotation or entering
// presentation view must not exchange an active video or lose audio.
export function sourceFor({ film, compact }, width, connection) {
  const constrained = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  return compact && (width <= 540 || constrained) ? compact : film;
}
