import { describe, expect, it } from 'vitest';
import { createHitchLog, formatHitchLog, isLongFrame, logHitch } from '../../src/logic/hitch-log.js';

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
