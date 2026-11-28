import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  deltaE,
  deltaEAllVision,
  hexToLab,
  minDeltaE,
  relativeLuminance,
  simulateCvd,
} from '../../src/logic/color-contrast.js';
import { ecologyPatchRgb, MEADOW_CB } from '../../src/logic/ecology.js';
import {
  BUBBLE_COLORS,
  FLOOR_SPECKS,
  PALETTE_COLOR_BLIND,
  PALETTE_STANDARD,
  THEME_HIGHLIGHTS,
} from '../../src/logic/visual-theme.js';

// Warm accents that sit next to bubbles in the renderer (frags 05/06): home walls, lamps, home banners.
const WARM_ACCENTS = ['#ffd477', '#fff3cf', '#ffd25e'];
const BERRY = '#ff4fd8';

function surroundings(palette, theme) {
  return [...palette, theme.hi, theme.hiDark, ...FLOOR_SPECKS, ...WARM_ACCENTS];
}

describe('colour helpers', () => {
  it('computes WCAG luminance and contrast', () => {
    expect(relativeLuminance('#000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 10);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 6);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('computes CIELAB and ΔE76', () => {
    const white = hexToLab('#ffffff');
    expect(white[0]).toBeCloseTo(100, 1);
    expect(Math.abs(white[1])).toBeLessThan(0.5);
    expect(deltaE('#123456', '#123456')).toBe(0);
    expect(deltaE('#000000', '#ffffff')).toBeCloseTo(100, 1);
    expect(minDeltaE('#000000', ['#ffffff', '#010101'])).toBeLessThan(1);
  });

  it('simulates protanopia and deuteranopia (Machado 2009, severity 1)', () => {
    // Pure red for a protanope, worked by hand from the matrix in linear RGB.
    const [r, g, b] = hexToLab(simulateCvd('#ff0000', 'protan'));
    const [r2, g2, b2] = hexToLab('#6d5f00');
    expect(Math.hypot(r - r2, g - g2, b - b2)).toBeLessThan(1);
    // Rows sum to 1, so greys are unchanged.
    for (const grey of ['#000000', '#808080', '#ffffff']) {
      expect(simulateCvd(grey, 'protan')).toBe(grey);
      expect(simulateCvd(grey, 'deutan')).toBe(grey);
    }
    // A textbook red / green pair: far apart normally, nearly the same colour for a deuteranope.
    expect(deltaE('#d62728', '#2ca02c')).toBeGreaterThan(100);
    expect(deltaE(simulateCvd('#d62728', 'deutan'), simulateCvd('#2ca02c', 'deutan'))).toBeLessThan(10);
    expect(deltaEAllVision('#d62728', '#2ca02c')).toBeLessThan(10);
    expect(() => simulateCvd('#ffffff', 'tritan')).toThrow();
  });
});

describe('bubble seed stands out from the ground', () => {
  it('is far from every island and accent colour in the standard palette', () => {
    expect(minDeltaE(BUBBLE_COLORS.seed, surroundings(PALETTE_STANDARD, THEME_HIGHLIGHTS.standard))).toBeGreaterThanOrEqual(40);
  });

  it('uses a seed in colour-blind mode that is far from every island and accent there', () => {
    expect(minDeltaE(BUBBLE_COLORS.seedCb, surroundings(PALETTE_COLOR_BLIND, THEME_HIGHLIGHTS.colorBlind))).toBeGreaterThanOrEqual(40);
  });

  it('keeps the colour-blind seed apart for protanopes and deuteranopes too', () => {
    const around = surroundings(PALETTE_COLOR_BLIND, THEME_HIGHLIGHTS.colorBlind);
    const worst = Math.min(...around.map((c) => deltaEAllVision(BUBBLE_COLORS.seedCb, c)));
    expect(worst).toBeGreaterThanOrEqual(25);
    // The hot pink it replaces sits ΔE ≈ 18 from a blue island for a protanope.
    expect(Math.min(...around.map((c) => deltaEAllVision(BUBBLE_COLORS.seed, c)))).toBeLessThan(25);
    expect(deltaEAllVision(BUBBLE_COLORS.seedCb, BERRY)).toBeGreaterThanOrEqual(25);
    expect(contrastRatio(BUBBLE_COLORS.seedCb, BUBBLE_COLORS.rimInk)).toBeGreaterThanOrEqual(4.5);
  });

  it('does not read as the berry', () => {
    expect(deltaE(BUBBLE_COLORS.seed, BERRY)).toBeGreaterThanOrEqual(25);
  });

  it('contrasts with the daylight rim ink', () => {
    expect(contrastRatio(BUBBLE_COLORS.seed, BUBBLE_COLORS.rimInk)).toBeGreaterThanOrEqual(4.5);
  });

  it('fixes the old yellow seed, which sat next to the slide glow and islands 6–8', () => {
    const old = '#ffd36b';
    expect(minDeltaE(old, surroundings(PALETTE_STANDARD, THEME_HIGHLIGHTS.standard))).toBeLessThan(15);
  });
});

describe('meadow stands out from the islands in colour-blind mode', () => {
  const toHex = ({ r, g, b }) =>
    '#' + [r, g, b].map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
  const meadow = (cb) => {
    const out = [];
    for (let t = 0; t < 15; t++) for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) out.push(toHex(ecologyPatchRgb(t, x, y, cb)));
    return out;
  };
  const worst = (cols) => Math.min(...cols.flatMap((m) => PALETTE_COLOR_BLIND.map((p) => deltaEAllVision(m, p))));

  it('keeps every colour-blind meadow cell ΔE ≥ 30 from every colour-blind island, for all three visions', () => {
    expect(worst(meadow(true))).toBeGreaterThanOrEqual(30);
  });

  it('documents why: the green meadow matches an orange island for red-green colour blindness', () => {
    expect(worst(meadow(false))).toBeLessThan(5);
  });

  it('stays a teal meadow green', () => {
    expect(MEADOW_CB.h).toBeGreaterThan(0.38);
    expect(MEADOW_CB.h).toBeLessThan(0.5);
  });
});
