import { describe, expect, it } from 'vitest';
import { groupByCategory, normalizeName, sortExercises } from './exercises';

describe('övningar', () => {
  it('sorterar per kategori med tävlingslyftet först', () => {
    const sorted = sortExercises([
      { name: 'Militärpress', category: 'accessory' },
      { name: 'Tempoknäböj', category: 'squat' },
      { name: 'Frontböj', category: 'squat' },
      { name: 'Knäböj', category: 'squat' },
      { name: 'Deficitmark', category: 'deadlift' },
      { name: 'Marklyft', category: 'deadlift' },
    ]);
    expect(sorted.map((e) => e.name)).toEqual([
      'Knäböj',
      'Frontböj',
      'Tempoknäböj',
      'Marklyft',
      'Deficitmark',
      'Militärpress',
    ]);
  });

  it('grupperar och hoppar över tomma kategorier', () => {
    const groups = groupByCategory([{ name: 'Bänkpress', category: 'bench' }]);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.label).toBe('Bänkpress');
  });

  it('jämför namn utan hänsyn till skiftläge och extra mellanslag', () => {
    expect(normalizeName('  Pausbänk   LÅNG ')).toBe(normalizeName('pausbänk lång'));
  });
});
