import { describe, expect, it } from 'vitest';
import { MIN_CONTRAST, contrastRatio, generatePalette, hexToHue } from './colorPalette';

const SEEDS = ['#15803D', '#8E24AA', '#2E7D32', '#22C55E', '#CE64E8', '#E11D48', '#EAB308'];
const DARK_CARDS = ['#161816', '#121212'];

function hueDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return Math.min(diff, 360 - diff);
}

describe('generatePalette', () => {
  it('returns exactly the requested number of hex colours', () => {
    for (const count of [1, 5, 14, 20]) {
      const palette = generatePalette(count, { seedHex: '#15803D', mode: 'light' });
      expect(palette).toHaveLength(count);
      for (const hex of palette) expect(hex).toMatch(/^#[0-9A-F]{6}$/);
    }
  });

  it('returns an empty list for zero, negative or non-finite counts', () => {
    expect(generatePalette(0, { seedHex: '#15803D', mode: 'light' })).toEqual([]);
    expect(generatePalette(-3, { seedHex: '#15803D', mode: 'light' })).toEqual([]);
    expect(generatePalette(Number.POSITIVE_INFINITY, { seedHex: '#15803D', mode: 'light' })).toEqual([]);
  });

  it('is deterministic', () => {
    const options = { seedHex: '#8E24AA', mode: 'dark' } as const;
    expect(generatePalette(14, options)).toEqual(generatePalette(14, options));
  });

  it('spaces hues evenly and keeps neighbouring indices far apart on the wheel', () => {
    for (const count of [5, 8, 14, 20]) {
      const hues = generatePalette(count, { seedHex: '#E11D48', mode: 'light' }).map(hexToHue);
      const sorted = [...hues].sort((a, b) => a - b);
      const gaps = sorted.map((hue, i) => hueDistance(hue, sorted[(i + 1) % count]!));
      expect(Math.min(...gaps)).toBeGreaterThan((360 / count) * 0.8);
      for (let i = 1; i < count; i++) expect(hueDistance(hues[i]!, hues[i - 1]!)).toBeGreaterThan(60);
    }
  });

  it('has no duplicate colours for counts up to 20', () => {
    for (const seedHex of SEEDS) {
      for (const mode of ['light', 'dark'] as const) {
        for (let count = 1; count <= 20; count++) {
          const palette = generatePalette(count, { seedHex, mode });
          expect(new Set(palette).size).toBe(count);
        }
      }
    }
  });

  it("starts at the seed's hue", () => {
    for (const seedHex of SEEDS) {
      for (const mode of ['light', 'dark'] as const) {
        const [first] = generatePalette(1, { seedHex, mode });
        expect(hueDistance(hexToHue(first!), hexToHue(seedHex))).toBeLessThan(1.5);
      }
    }
  });

  it('clears 3:1 contrast against white in light mode', () => {
    for (const seedHex of SEEDS) {
      for (const hex of generatePalette(20, { seedHex, mode: 'light' })) {
        expect(contrastRatio(hex, '#FFFFFF')).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
    }
  });

  it('clears 3:1 contrast against the dark card surfaces in dark mode', () => {
    for (const seedHex of SEEDS) {
      for (const backgroundHex of DARK_CARDS) {
        for (const hex of generatePalette(20, { seedHex, mode: 'dark', backgroundHex })) {
          expect(contrastRatio(hex, backgroundHex)).toBeGreaterThanOrEqual(MIN_CONTRAST);
        }
      }
    }
  });
});

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
  });
});

describe('hexToHue', () => {
  it('reads primary hues and rejects malformed input', () => {
    expect(hexToHue('#FF0000')).toBe(0);
    expect(hexToHue('#00FF00')).toBe(120);
    expect(hexToHue('#00F')).toBe(240);
    expect(() => hexToHue('green')).toThrow(/Invalid hex colour/);
  });
});
