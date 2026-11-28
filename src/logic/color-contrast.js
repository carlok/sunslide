/** Small colour-distance helpers (sRGB hex → CIELAB, ΔE76, WCAG contrast) for palette guards. */

function hexToRgb(hex) {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function srgbToLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** WCAG relative luminance, 0–1. */
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1–21. */
export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** CIELAB (D65) from sRGB hex. */
export function hexToLab(hex) {
  const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIE76 colour difference. */
export function deltaE(hexA, hexB) {
  const a = hexToLab(hexA);
  const b = hexToLab(hexB);
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/** Smallest ΔE between `hex` and any colour in `others`. */
export function minDeltaE(hex, others) {
  let m = Infinity;
  for (const o of others) m = Math.min(m, deltaE(hex, o));
  return m;
}

// Machado, Oliveira & Fernandes (2009) dichromacy matrices, severity 1.0, applied in linear RGB.
const CVD = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
};

function linearToSrgb8(v) {
  const c = Math.min(1, Math.max(0, v));
  const s = c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(s * 255);
}

/** How `hex` looks to a protanope or deuteranope (sRGB hex). */
export function simulateCvd(hex, type) {
  const m = CVD[type];
  if (!m) throw new Error(`unknown colour-vision type ${type}`);
  const lin = hexToRgb(hex).map(srgbToLinear);
  const out = m.map((row) => linearToSrgb8(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]));
  return '#' + out.map((c) => c.toString(16).padStart(2, '0')).join('');
}

/** ΔE76 as seen with normal vision, protanopia and deuteranopia: the smallest of the three. */
export function deltaEAllVision(hexA, hexB) {
  return Math.min(
    deltaE(hexA, hexB),
    deltaE(simulateCvd(hexA, 'protan'), simulateCvd(hexB, 'protan')),
    deltaE(simulateCvd(hexA, 'deutan'), simulateCvd(hexB, 'deutan')),
  );
}
