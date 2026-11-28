import { describe, expect, it } from 'vitest';
import { blinkOff, wave } from '../../src/logic/motion.js';

describe('motion', () => {
  it('wave matches Math.sin with full motion', () => {
    for (const t of [0, 0.3, 1.7, 12.25]) {
      expect(wave(t, 4.5, false)).toBeCloseTo(Math.sin(t * 4.5), 12);
      expect(wave(t, 6, false, 1.2)).toBeCloseTo(Math.sin(t * 6 + 1.2), 12);
    }
  });

  it('wave holds the midpoint under reduced motion', () => {
    for (const t of [0, 0.3, 1.7, 12.25]) expect(wave(t, 4.5, true, 2)).toBe(0);
  });

  it('blinkOff alternates at the given rate', () => {
    expect(blinkOff(0.05, 6, false)).toBe(false);
    expect(blinkOff(0.2, 6, false)).toBe(true);
    expect(blinkOff(0.4, 6, false)).toBe(false);
  });

  it('blinkOff never hides anything under reduced motion', () => {
    for (let t = 0; t < 2; t += 0.01) expect(blinkOff(t, 6, true)).toBe(false);
  });
});
