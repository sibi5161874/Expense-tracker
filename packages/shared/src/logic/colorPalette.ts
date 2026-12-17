/**
 * Categorical chart colours generated from one seed colour by hue rotation — a simplified
 * take on the "Rainbow" style in Monet-style tonal palettes: the seed fixes the starting hue,
 * the wheel is split into `count` even steps, and saturation/lightness are fixed per mode so
 * the set reads as one family.
 *
 * Even 360/count spacing maximises the smallest hue gap (golden-angle rotation, by contrast,
 * leaves index 13 only 12.5° from index 0). The steps are visited in a coprime-stride order
 * near count × 0.382 rather than in wheel order, so neighbouring chart slices — which are
 * neighbouring indices — land far apart instead of shading into each other.
 */

export type PaletteMode = 'light' | 'dark';

export interface GeneratePaletteOptions {
  seedHex: string;
  mode: PaletteMode;
  /** Surface the colours sit on; every colour is held to MIN_CONTRAST against it. */
  backgroundHex?: string;
}

export const MIN_CONTRAST = 3;

const GOLDEN_FRACTION = 0.381966;

const MODE_TONE: Record<PaletteMode, { saturation: number; lightness: number; background: string }> = {
  light: { saturation: 0.62, lightness: 0.42, background: '#FFFFFF' },
  dark: { saturation: 0.6, lightness: 0.64, background: '#161816' },
};

const LIGHTNESS_STEP = 0.01;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.trim().replace(/^#/, '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    throw new Error(`Invalid hex colour "${hex}": expected #RGB or #RRGGBB.`);
  }
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: Rgb): string {
  const part = (v: number) => Math.round(v).toString(16).padStart(2, '0').toUpperCase();
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Hue in degrees [0, 360) of an sRGB hex. Achromatic greys report 0. */
export function hexToHue(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  if (delta === 0) return 0;

  let hue: number;
  if (max === rn) hue = ((gn - bn) / delta) % 6;
  else if (max === gn) hue = (bn - rn) / delta + 2;
  else hue = (rn - gn) / delta + 4;
  return (hue * 60 + 360) % 360;
}

function hslToRgb(hue: number, saturation: number, lightness: number): Rgb {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const sector = hue / 60;
  const x = chroma * (1 - Math.abs((sector % 2) - 1));
  const m = lightness - chroma / 2;
  const [r1, g1, b1] = rgbSector(sector, chroma, x);
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

function rgbSector(sector: number, chroma: number, x: number): [number, number, number] {
  if (sector < 1) return [chroma, x, 0];
  if (sector < 2) return [x, chroma, 0];
  if (sector < 3) return [0, chroma, x];
  if (sector < 4) return [0, x, chroma];
  if (sector < 5) return [x, 0, chroma];
  return [chroma, 0, x];
}

function channelToLinear(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(rgb: Rgb): number {
  return 0.2126 * channelToLinear(rgb.r) + 0.7152 * channelToLinear(rgb.g) + 0.0722 * channelToLinear(rgb.b);
}

/** WCAG 2.x contrast ratio between two sRGB hex colours, 1–21. */
export function contrastRatio(hexA: string, hexB: string): number {
  const a = relativeLuminance(hexToRgb(hexA));
  const b = relativeLuminance(hexToRgb(hexB));
  const [lighter, darker] = a > b ? [a, b] : [b, a];
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Fixed lightness can't hold contrast at every hue (yellow is far brighter than blue at the
 * same HSL lightness), so each colour starts at the mode's lightness and walks away from the
 * background — darker in light mode, lighter in dark mode — until it clears MIN_CONTRAST.
 */
function toneForHue(hue: number, mode: PaletteMode, background: string): string {
  const { saturation, lightness } = MODE_TONE[mode];
  const direction = mode === 'light' ? -1 : 1;
  let current = lightness;
  let hex = rgbToHex(hslToRgb(hue, saturation, current));
  while (contrastRatio(hex, background) < MIN_CONTRAST && current > 0 && current < 1) {
    current = Math.min(1, Math.max(0, current + direction * LIGHTNESS_STEP));
    hex = rgbToHex(hslToRgb(hue, saturation, current));
  }
  return hex;
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b);
}

/** Step through the `count` hue slots so consecutive indices sit roughly 0.38 of a turn apart. */
function strideFor(count: number): number {
  const target = Math.max(1, Math.round(count * GOLDEN_FRACTION));
  for (let offset = 0; offset < count; offset++) {
    for (const candidate of [target - offset, target + offset]) {
      if (candidate >= 1 && candidate < count && greatestCommonDivisor(candidate, count) === 1) return candidate;
    }
  }
  return 1;
}

/**
 * `count` distinct chart colours: the first at the seed's hue, the rest on even hue steps
 * round the wheel. Deterministic for the same inputs.
 */
export function generatePalette(count: number, { seedHex, mode, backgroundHex }: GeneratePaletteOptions): string[] {
  if (!Number.isFinite(count) || count <= 0) return [];
  const total = Math.floor(count);
  const seedHue = hexToHue(seedHex);
  const background = backgroundHex ?? MODE_TONE[mode].background;
  const stride = strideFor(total);
  const step = 360 / total;
  return Array.from({ length: total }, (_, index) =>
    toneForHue((seedHue + ((index * stride) % total) * step) % 360, mode, background)
  );
}
