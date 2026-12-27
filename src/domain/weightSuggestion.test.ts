import { describe, expect, it } from 'vitest';
import type { PlannedSetGroup, WorkoutSet } from './types';
import { currentOneRm, formatGroupSuggestions, suggestGroupWeights, suggestWeight } from './weightSuggestion';

const DAY = 86_400_000;
const NOW = 100 * DAY;
const set = (weightKg: number, reps: number, rpe?: number, extra: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: `${weightKg}`,
  workoutExerciseId: 'we',
  position: 0,
  weightKg,
  reps,
  rpe,
  countsInVolume: true,
  completedAt: 1,
  ...extra,
});
const ago = (days: number, ...sets: WorkoutSet[]) => ({ startedAt: NOW - days * DAY, sets });
const group = (extra: Partial<PlannedSetGroup>): PlannedSetGroup => ({
  id: 'g',
  plannedExerciseId: 'pe',
  position: 0,
  setCount: 1,
  reps: 3,
  load: { kind: 'none' },
  ...extra,
});
const rpe = (reps: number, value: number) => group({ reps, intensityKind: 'rpe', intensityValue: value });

describe('aktuellt e1RM', () => {
  it('tar det bästa setet de senaste fyra veckorna', () => {
    const best = currentOneRm([ago(40, set(300, 1, 10)), ago(20, set(200, 1, 10)), ago(3, set(150, 1, 10))], NOW);
    expect(best).toMatchObject({ e1rm: 200, startedAt: NOW - 20 * DAY });
  });

  it('använder det senaste tillfället om inget är färskt', () => {
    expect(currentOneRm([ago(60, set(200, 1, 10)), ago(40, set(180, 1, 10))], NOW)?.e1rm).toBe(180);
    expect(currentOneRm([], NOW)).toBeUndefined();
  });

  it('tar inte med pass efter tidpunkten', () => {
    expect(currentOneRm([ago(5, set(150, 1, 10)), ago(1, set(200, 1, 10))], NOW - 2 * DAY)?.e1rm).toBe(150);
  });

  it('litar hellre på få reps än på många', () => {
    expect(currentOneRm([ago(2, set(100, 20)), ago(3, set(150, 1, 10))], NOW)?.e1rm).toBe(150);
    expect(currentOneRm([ago(2, set(100, 20))], NOW)?.set.reps).toBe(20);
  });

  it('håller isär sidorna', () => {
    const history = [ago(2, set(20, 1, 10, { side: 'left' }), set(18, 1, 10, { side: 'right' }))];
    expect(currentOneRm(history, NOW, 'left')?.e1rm).toBe(20);
    expect(currentOneRm(history, NOW, 'right')?.e1rm).toBe(18);
  });
});

describe('viktförslag', () => {
  it('räknar RPE-tabellen baklänges och avrundar till viktsteget', () => {
    expect(suggestWeight(200, 3, 8, 2.5)).toBe(172.5); // 5 effektiva reps = 86,3 %
    expect(suggestWeight(200, 1, 10, 2.5)).toBe(200);
    expect(suggestWeight(200, 3, 8, 5)).toBe(175);
  });

  it('ger tyngre förslag när RPE ökar per vecka', () => {
    const weights = [7, 7.5, 8, 8.5].map((r) => suggestWeight(165, 3, r, 2.5));
    expect(weights).toEqual([137.5, 140, 142.5, 145]);
  });

  it('räknar backoff från förslaget och låter egen vikt vara', () => {
    const backoff = group({ load: { kind: 'relative', value: -10 } });
    expect(suggestGroupWeights([rpe(3, 8), backoff], 200, 2.5)).toEqual([172.5, 155]);
    expect(suggestGroupWeights([group({ load: { kind: 'kg', value: 100 } }), backoff], 200, 2.5)).toEqual([undefined, 90]);
    expect(suggestGroupWeights([group({ load: { kind: 'percent', value: 80 } }), backoff], 200, 2.5)).toEqual([undefined, undefined]);
  });

  it('ger inget förslag utan RPE eller historik', () => {
    expect(suggestGroupWeights([group({})], 200, 2.5)).toEqual([undefined]);
    expect(suggestGroupWeights([rpe(3, 8)], undefined, 2.5)).toEqual([undefined]);
  });

  it('skriver ut förslaget, per sida om de skiljer sig', () => {
    const source = (e1rm: number) => ({ e1rm, set: set(1, 1), startedAt: 0 });
    const oneRms = { both: source(200), left: source(40), right: source(30) };
    expect(formatGroupSuggestions([rpe(3, 8)], oneRms, false, 2.5)).toEqual(['≈ 172,5 kg']);
    expect(formatGroupSuggestions([rpe(1, 10)], oneRms, true, 2.5)).toEqual(['≈ V 40 / H 30 kg']);
    expect(formatGroupSuggestions([rpe(1, 10)], undefined, true, 2.5)).toEqual([undefined]);
  });
});
