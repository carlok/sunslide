/**
 * Ring buffer of frame hitches and the events around them (pure).
 * A black/white flash on a real device leaves no trace in the console; this keeps the last few
 * long frames, resizes, context losses, shader compiles and quality steps so `?debug` can copy them.
 */

export const HITCH_LOG_SIZE = 40;

export function createHitchLog(size = HITCH_LOG_SIZE) {
  return { size, items: [], total: 0 };
}

/** Record one event; the oldest falls off once `size` is reached. */
export function logHitch(log, t, kind, detail = '') {
  log.items.push({ t, kind, detail: String(detail) });
  if (log.items.length > log.size) log.items.shift();
  log.total++;
  return log;
}

/**
 * A frame counts as a hitch when it is long in absolute terms and well behind the display's own
 * cadence, so a steady 30 Hz panel (33 ms frames) is not logged on every frame.
 */
export function isLongFrame(frameMs, cadenceMs, { minMs = 50, factor = 2.5 } = {}) {
  const cadence = cadenceMs > 0 ? cadenceMs : 1000 / 60;
  return frameMs > minMs && frameMs > factor * cadence;
}

/** Plain-text dump: one header line of context, then the most recent `limit` events, oldest first. */
export function formatHitchLog(log, meta = {}, limit = log.size) {
  const head = Object.entries(meta)
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  const rows = log.items.slice(-limit).map((e) => `${e.t.toFixed(2)}s ${e.kind}${e.detail ? ' ' + e.detail : ''}`);
  const dropped = log.total - log.items.length;
  return [head, ...(dropped > 0 ? [`(${dropped} older events dropped)`] : []), ...rows].filter(Boolean).join('\n');
}
