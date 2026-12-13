import { describe, expect, it } from 'vitest';
import { estimateOneRm, percentOfOneRm, setOneRm } from './e1rm';

describe('e1RM (RPE-tabellen)', () => {
  it('ger vikten själv för 1 rep @ RPE 10', () => {
    expect(estimateOneRm(200, 1, 10)).toBe(200);
  });

  it('räknar reps i reserv som effektiva reps', () => {
    // 3 @ RPE 8 = 5 effektiva reps = 86,3 %
    expect(estimateOneRm(172.6, 3, 8)).toBeCloseTo(200, 1);
    // samma som 5 reps @ RPE 10
    expect(estimateOneRm(150, 3, 8)).toBeCloseTo(estimateOneRm(150, 5, 10)!, 10);
  });

  it('interpolerar halva RPE-steg', () => {
    expect(percentOfOneRm(1.5)).toBeCloseTo(97.75, 5);
    expect(estimateOneRm(100, 1, 9.5)).toBeCloseTo(100 / 0.9775, 5);
  });

  it('räknar set utan RPE som RPE 10', () => {
    expect(estimateOneRm(150, 5)).toBe(estimateOneRm(150, 5, 10));
  });

  it('fortsätter kurvan mjukt över 12 reps', () => {
    expect(percentOfOneRm(12)).toBeCloseTo(68, 5);
    expect(percentOfOneRm(13)).toBeLessThan(68);
    expect(percentOfOneRm(13)).toBeGreaterThan(64);
    expect(percentOfOneRm(30)).toBeGreaterThan(0);
  });

  it('blir lägre ju fler effektiva reps', () => {
    for (let r = 1; r < 25; r += 0.5) expect(percentOfOneRm(r + 0.5)).toBeLessThan(percentOfOneRm(r));
  });

  it('saknar värde när vikt eller reps saknas', () => {
    expect(estimateOneRm(undefined, 5)).toBeUndefined();
    expect(estimateOneRm(100, 0)).toBeUndefined();
    expect(setOneRm({ weightKg: 100 })).toBeUndefined();
  });

  it('använder setets normaliserade rpe', () => {
    expect(setOneRm({ weightKg: 172.6, reps: 3, rpe: 8 })).toBeCloseTo(200, 1);
  });
});
