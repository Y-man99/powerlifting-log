import { describe, expect, it } from 'vitest';
import { buildSetsCsv, CSV_COLUMNS, csvField } from './csv';

describe('CSV-export', () => {
  const startedAt = new Date(2026, 11, 14, 18, 5).getTime();

  it('skriver rubrikrad och set med decimalkomma och semikolon', () => {
    const csv = buildSetsCsv([
      {
        startedAt,
        programLabel: 'Block 1 · Dag 1',
        exerciseName: 'Knäböj',
        setNumber: 1,
        set: {
          id: 's1',
          workoutExerciseId: 'we',
          position: 0,
          weightKg: 142.5,
          reps: 3,
          side: 'left',
          intensityKind: 'rpe',
          intensityValue: 8.5,
          rpe: 8.5,
          countsInVolume: true,
          completedAt: startedAt,
          planned: { reps: 3, intensityKind: 'rpe', intensityValue: 8 },
        },
      },
    ]);
    const [header, row] = csv.trimEnd().split('\r\n');
    expect(header).toBe(CSV_COLUMNS.join(';'));
    const cells = row!.split(';');
    expect(cells.slice(0, 9)).toEqual(['2026-12-14', '18:05', 'Block 1 · Dag 1', 'Knäböj', '1', '142,5', '3', '8,5', '']);
    expect(cells[9]).toMatch(/^\d+,\d$/);
    expect(cells.slice(10)).toEqual(['ja', 'ja', '3 @ RPE 8', 'vänster']);
  });

  it('citerar fält med specialtecken', () => {
    expect(csvField('Böj; tung')).toBe('"Böj; tung"');
    expect(csvField('Säger "hej"')).toBe('"Säger ""hej"""');
    expect(csvField('Vanlig')).toBe('Vanlig');
  });

  it('ger tomt e1RM för set som inte är utförda', () => {
    const csv = buildSetsCsv([
      { startedAt, exerciseName: 'Bänkpress', setNumber: 2, set: { id: 's2', workoutExerciseId: 'we', position: 1, weightKg: 100, reps: 5, countsInVolume: false } },
    ]);
    const cells = csv.trimEnd().split('\r\n')[1]!.split(';');
    expect(cells[9]).toBe('');
    expect(cells[10]).toBe('nej');
    expect(cells[11]).toBe('nej');
  });
});
