/** Oscillations that respect reduced motion (pure). */

/**
 * `Math.sin(time * rate + phase)`, or 0 under reduced motion, so `base + amp * wave(...)` holds its
 * midpoint instead of pulsing. `rate` is in radians per second, like the call sites it replaces.
 */
export function wave(time, rate, reduced, phase = 0) {
  return reduced ? 0 : Math.sin(time * rate + phase);
}

/**
 * Square-wave blink: true during the "off" half of each period at `hz` toggles per second.
 * Never off under reduced motion, so nothing flashes; callers show the state some steady way.
 */
export function blinkOff(time, hz, reduced) {
  return !reduced && (Math.floor(time * hz) & 1) === 1;
}
