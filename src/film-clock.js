// The film has an opening and a closing shot around the seven course modules.
// The first and last shots share a pose. Keep the chapter index independent
// from the module index so existing links still open the intended instrument.
export const seconds = 8;
export function program(ids) {
  const count = ids.length + 2;
  const duration = count * seconds;
  const wrap = (n) => ((n % count) + count) % count;
  function cue(part) {
    if (part === 'closing') return count - 1;
    return ids.indexOf(part) + 1;
  }
  function position(time) {
    const u = Math.min(count, Math.max(0, time / seconds));
    const chapter = Math.min(count - 1, Math.floor(u));
    const module = chapter > 0 && chapter < count - 1 ? chapter - 1 : null;
    const fraction = u - chapter;
    const part = chapter === 0 ? 'opening' : chapter === count - 1 ? 'closing' : 'scene';
    return { chapter, module, fraction, part };
  }
  function at(n, play = true) {
    const chapter = wrap(n);
    if (chapter === 0) return 0;
    if (chapter === count - 1) return chapter * seconds + (play ? 0 : 5.4);
    return chapter * seconds + (play ? 0.25 : 2.25);
  }
  return { count, duration, wrap, cue, at, position };
}

// Keep the full name on the opening card, including when playback wraps.
// The sign-off gives way to the opening during the final release.
export function identity(part, fraction) {
  const t = fraction * seconds;
  const signoff = part === 'closing' && t < 7.06;
  let opacity = 1;
  if (part === 'closing') {
    const u = Math.min(1, Math.abs(t - 7.06) / (signoff ? 0.46 : 0.55));
    opacity = u * u * (3 - 2 * u);
  }
  return { signoff, opacity };
}
