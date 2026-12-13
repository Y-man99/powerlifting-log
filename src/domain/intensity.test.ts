import { describe, expect, it } from 'vitest';
import {
  convertIntensity,
  formatEquivalent,
  formatIntensity,
  isValidIntensity,
  rpeToRir,
  toRpe,
} from './intensity';

describe('RPE ↔ RIR', () => {
  it('räknar om RIR till RPE som 10 − RIR', () => {
    expect(toRpe('rir', 0)).toBe(10);
    expect(toRpe('rir', 2)).toBe(8);
    expect(toRpe('rir', 5)).toBe(5);
  });

  it('lämnar RPE oförändrat', () => {
    expect(toRpe('rpe', 7.5)).toBe(7.5);
  });

  it('räknar om RPE till RIR, inklusive halvsteg', () => {
    expect(rpeToRir(8)).toBe(2);
    expect(rpeToRir(7.5)).toBe(2.5);
    expect(rpeToRir(10)).toBe(0);
  });

  it('konverterar mellan skalorna och anpassar till RIR:s heltalssteg', () => {
    expect(convertIntensity('rpe', 8, 'rir')).toBe(2);
    expect(convertIntensity('rpe', 7.5, 'rir')).toBe(2); // avrundas försiktigt nedåt
    expect(convertIntensity('rpe', 3, 'rir')).toBe(5); // max 5 (= 5+)
    expect(convertIntensity('rir', 3, 'rpe')).toBe(7);
    expect(convertIntensity('rir', 3, 'rir')).toBe(3);
  });
});

describe('isValidIntensity', () => {
  it('godtar RPE i halvsteg mellan 1 och 10', () => {
    expect(isValidIntensity('rpe', 6)).toBe(true);
    expect(isValidIntensity('rpe', 7.5)).toBe(true);
    expect(isValidIntensity('rpe', 10)).toBe(true);
    expect(isValidIntensity('rpe', 7.25)).toBe(false);
    expect(isValidIntensity('rpe', 10.5)).toBe(false);
    expect(isValidIntensity('rpe', 0)).toBe(false);
  });

  it('godtar RIR som heltal 0–5', () => {
    expect(isValidIntensity('rir', 0)).toBe(true);
    expect(isValidIntensity('rir', 5)).toBe(true);
    expect(isValidIntensity('rir', 2.5)).toBe(false);
    expect(isValidIntensity('rir', 6)).toBe(false);
    expect(isValidIntensity('rir', -1)).toBe(false);
  });

  it('avvisar NaN och oändligheter', () => {
    expect(isValidIntensity('rpe', Number.NaN)).toBe(false);
    expect(isValidIntensity('rir', Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe('formatering', () => {
  it('visar svenska decimaler och 5+ för RIR 5', () => {
    expect(formatIntensity('rpe', 7.5)).toBe('RPE 7,5');
    expect(formatIntensity('rir', 2)).toBe('RIR 2');
    expect(formatIntensity('rir', 5)).toBe('RIR 5+');
  });

  it('visar motsvarigheten i den andra skalan', () => {
    expect(formatEquivalent('rpe', 7.5)).toBe('≈ RIR 2,5');
    expect(formatEquivalent('rir', 1)).toBe('≈ RPE 9');
    expect(formatEquivalent('rir', 5)).toBe('≈ RPE 5 eller lägre');
  });
});
