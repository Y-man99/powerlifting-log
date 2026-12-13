import { describe, expect, it } from 'vitest';
import { e1rmSeries, findPrs, repRecords, weeklyVolume, weekStart, type HistorySet } from './analysis';
import { estimateOneRm } from './e1rm';

const DAY = 86_400_000;
const mon = new Date(2026, 11, 14, 18).getTime(); // måndag 14 dec 2026, 18:00

let n = 0;
function h(workoutId: string, startedAt: number, weightKg: number, reps: number, extra: Partial<HistorySet['set']> = {}): HistorySet {
  n++;
  return {
    workoutId,
    startedAt,
    set: { id: `s${n}`, workoutExerciseId: 'we', position: n, weightKg, reps, countsInVolume: true, completedAt: startedAt, ...extra },
  };
}

describe('e1RM över tid', () => {
  it('tar bästa e1RM per pass i datumordning', () => {
    const series = e1rmSeries([
      h('w2', mon + 7 * DAY, 160, 3, { rpe: 8 }),
      h('w1', mon, 150, 5, { rpe: 8 }),
      h('w1', mon, 170, 1, { rpe: 8 }),
    ]);
    expect(series.map((p) => p.workoutId)).toEqual(['w1', 'w2']);
    expect(series[0]!.e1rm).toBeCloseTo(Math.max(estimateOneRm(150, 5, 8)!, estimateOneRm(170, 1, 8)!), 10);
  });

  it('hoppar över set som inte är avbockade', () => {
    expect(e1rmSeries([h('w1', mon, 200, 1, { completedAt: undefined })])).toEqual([]);
  });
});

describe('volym per vecka', () => {
  it('räknar veckor från måndag', () => {
    expect(weekStart(mon + 6 * DAY)).toBe('2026-12-14'); // söndag
    expect(weekStart(mon + 7 * DAY)).toBe('2026-12-21');
  });

  it('summerar volym och fyller i tomma veckor', () => {
    const weeks = weeklyVolume([
      h('w1', mon, 100, 5),
      h('w1', mon + DAY, 100, 5),
      h('w3', mon + 14 * DAY, 100, 3),
      h('w3', mon + 14 * DAY, 60, 10, { countsInVolume: false }),
    ]);
    expect(weeks).toEqual([
      { week: '2026-12-14', volumeKg: 1000, sets: 2 },
      { week: '2026-12-21', volumeKg: 0, sets: 0 },
      { week: '2026-12-28', volumeKg: 300, sets: 1 },
    ]);
  });
});

describe('personliga rekord', () => {
  it('ger tyngsta vikt för minst n reps', () => {
    const records = repRecords([h('w1', mon, 150, 5), h('w2', mon + DAY, 160, 2), h('w3', mon + 2 * DAY, 140, 8)], 8);
    expect(records.map((r) => [r.reps, r.weightKg])).toEqual([
      [1, 160],
      [2, 160],
      [3, 150],
      [4, 150],
      [5, 150],
      [6, 140],
      [7, 140],
      [8, 140],
    ]);
    expect(records[2]?.actualReps).toBe(5);
  });

  it('markerar rekord i ett nytt pass', () => {
    const previous = [h('old', mon, 150, 5, { rpe: 9 }), h('old', mon, 160, 2, { rpe: 9 })];
    const repsPr = h('new', mon + DAY, 155, 4, { rpe: 10 }); // tyngre än 150 för ≥4 reps
    const notPr = h('new', mon + DAY, 150, 3, { rpe: 10 });
    const e1rmPr = h('new', mon + DAY, 170, 2, { rpe: 9 }); // nytt 2RM och högre e1RM
    const prs = findPrs(previous, [repsPr, notPr, e1rmPr]);
    expect(prs.get(repsPr.set.id)).toEqual(['reps']);
    expect(prs.has(notPr.set.id)).toBe(false);
    expect(prs.get(e1rmPr.set.id)).toEqual(['e1rm', 'reps']);
  });

  it('räknar med tidigare set i samma pass', () => {
    const previous = [h('old', mon, 100, 5)];
    const first = h('new', mon + DAY, 110, 5);
    const second = h('new', mon + DAY, 110, 5);
    const prs = findPrs(previous, [first, second]);
    expect(prs.has(first.set.id)).toBe(true);
    expect(prs.has(second.set.id)).toBe(false);
  });

  it('markerar inget första gången övningen görs', () => {
    expect(findPrs([], [h('new', mon, 100, 5)]).size).toBe(0);
  });
});
