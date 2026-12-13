import { describe, expect, it } from 'vitest';
import { normalizeName, sortExercises } from './exercises';

describe('övningar', () => {
  it('sorterar tävlingslyften först och resten i bokstavsordning', () => {
    const sorted = sortExercises([
      { name: 'Militärpress' },
      { name: 'Marklyft' },
      { name: 'Deficitmark' },
      { name: 'Bänkpress' },
      { name: 'Knäböj' },
      { name: 'Ärtpress' },
    ]);
    expect(sorted.map((e) => e.name)).toEqual([
      'Knäböj',
      'Bänkpress',
      'Marklyft',
      'Deficitmark',
      'Militärpress',
      'Ärtpress',
    ]);
  });

  it('jämför namn utan hänsyn till skiftläge och extra mellanslag', () => {
    expect(normalizeName('  Pausbänk   LÅNG ')).toBe(normalizeName('pausbänk lång'));
  });
});
