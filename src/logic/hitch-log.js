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
 * A frame counts as a hitch when it is long in absolute terms, well behind the display's own cadence
 * and well behind the frames just before it. The last part matters on a slow device: at a steady
 * 15 fps every frame is "behind the display", and logging each one would push the real spikes out.
 * `typicalMs` is a running average of recent frames (see `trackFrameTime`).
 */
export function isLongFrame(frameMs, cadenceMs, typicalMs = 0, { minMs = 50, factor = 2.5 } = {}) {
  const cadence = cadenceMs > 0 ? cadenceMs : 1000 / 60;
  return frameMs > minMs && frameMs > factor * cadence && frameMs > factor * (typicalMs || 0);
}

/**
 * Running average of frame times for `isLongFrame`. Call after the check, so a spike doesn't raise its
 * own bar; one huge frame moves the average by at most a few frames' worth.
 */
export function trackFrameTime(typicalMs, frameMs, k = 0.1) {
  if (!(frameMs > 0)) return typicalMs;
  if (!(typicalMs > 0)) return frameMs;
  return typicalMs + (Math.min(frameMs, typicalMs * 4) - typicalMs) * k;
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
