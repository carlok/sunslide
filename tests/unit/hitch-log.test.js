import { describe, expect, it } from 'vitest';
import { createHitchLog, formatHitchLog, isLongFrame, logHitch, trackFrameTime } from '../../src/logic/hitch-log.js';

describe('hitch-log', () => {
  it('keeps only the newest events', () => {
    const log = createHitchLog(3);
    for (let i = 0; i < 5; i++) logHitch(log, i, 'long-frame', `${60 + i}ms`);
    expect(log.items.map((e) => e.t)).toEqual([2, 3, 4]);
    expect(log.total).toBe(5);
  });

  it('flags frames that are long and behind the display cadence', () => {
    expect(isLongFrame(40, 16.7)).toBe(false); // under the absolute floor
    expect(isLongFrame(70, 16.7)).toBe(true);
    expect(isLongFrame(70, 33.3)).toBe(false); // a 30 Hz panel's normal two-vsync hiccup
    expect(isLongFrame(120, 33.3)).toBe(true);
    expect(isLongFrame(70, 0)).toBe(true); // unknown cadence assumes 60 Hz
  });

  it('does not flag every frame of a steadily slow device, only its spikes', () => {
    let typical = 0;
    let flagged = 0;
    const frames = [...Array(60).fill(66), 321, ...Array(30).fill(66), 1004, ...Array(30).fill(66)];
    const spikes = [];
    for (const f of frames) {
      if (isLongFrame(f, 12, typical)) {
        flagged++;
        spikes.push(f);
      }
      typical = trackFrameTime(typical, f);
    }
    // Only the first frame (no history yet) and the two spikes.
    expect(spikes).toEqual([66, 321, 1004]);
    expect(flagged).toBe(3);
    // A spike barely moves the average.
    expect(trackFrameTime(66, 1004)).toBeLessThan(66 * 1.35);
    expect(trackFrameTime(0, 40)).toBe(40);
    expect(trackFrameTime(40, 0)).toBe(40);
  });

  it('formats a copyable dump with context first', () => {
    const log = createHitchLog(2);
    logHitch(log, 1.234, 'resize', '390x780@2');
    logHitch(log, 2.5, 'webglcontextlost');
    logHitch(log, 3, 'long-frame', '95ms');
    const text = formatHitchLog(log, { q: 1, dpr: 2 });
    expect(text.split('\n')).toEqual(['q=1 dpr=2', '(1 older events dropped)', '2.50s webglcontextlost', '3.00s long-frame 95ms']);
    expect(formatHitchLog(log, {}, 1)).toBe('(1 older events dropped)\n3.00s long-frame 95ms');
  });
});
