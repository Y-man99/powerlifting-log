import { describe, expect, it } from 'vitest';
import {
  CURRENT_EXPORT_VERSION,
  EXPORT_FORMAT_ID,
  createExportFile,
  parseExportFile,
  serializeExportFile,
  type ExportData,
} from './exportFormat';

/** Ett komplett dataset där alla tabeller och alla valfria fält används. */
function sampleData(): ExportData {
  return {
    exercises: [
      { id: 'ex-squat', name: 'Knäböj', note: 'Tävling', unilateral: true, createdAt: 1, updatedAt: 2 },
      { id: 'ex-bench', name: 'Pausbänk (lång paus)', createdAt: 1, updatedAt: 1 },
    ],
    workouts: [
      {
        id: 'w1',
        startedAt: 1_765_000_000_000,
        endedAt: 1_765_004_000_000,
        notes: 'Kändes tungt – sov dåligt',
        bodyweightKg: 82.4,
        programId: 'p1',
        programDayNumber: 1,
      },
      { id: 'w2', startedAt: 1_765_100_000_000 }, // pågående pass utan valfria fält
    ],
    workoutExercises: [
      { id: 'we1', workoutId: 'w1', exerciseId: 'ex-squat', position: 0, notes: 'Bälte', plannedExerciseId: 'pe1', compareWeekday: 2 },
      { id: 'we2', workoutId: 'w2', exerciseId: 'ex-bench', position: 0 },
    ],
    sets: [
      {
        id: 's1',
        workoutExerciseId: 'we1',
        position: 0,
        weightKg: 60,
        reps: 5,
        countsInVolume: false,
        completedAt: 1_765_000_100_000,
      },
      {
        id: 's2',
        workoutExerciseId: 'we1',
        position: 1,
        weightKg: 182.5,
        reps: 1,
        intensityKind: 'rpe',
        intensityValue: 8.5,
        rpe: 8.5,
        countsInVolume: true,
        completedAt: 1_765_000_500_000,
        planned: { reps: 1, intensityKind: 'rpe', intensityValue: 8, percent: 85 },
      },
      {
        id: 's3',
        workoutExerciseId: 'we2',
        position: 0,
        weightKg: 100,
        reps: 5,
        intensityKind: 'rir',
        intensityValue: 2,
        rpe: 8,
        countsInVolume: true,
      },
    ],
    programs: [
      { id: 'p1', name: 'Block 1', notes: 'Volym', startDate: '2026-12-14', isActive: true, createdAt: 5, updatedAt: 6 },
    ],
    programDays: [
      { id: 'pd1', programId: 'p1', dayNumber: 1, name: 'Tung böj' },
      { id: 'pd7', programId: 'p1', dayNumber: 7 },
    ],
    plannedExercises: [{ id: 'pe1', programDayId: 'pd1', exerciseId: 'ex-squat', position: 0 }],
    plannedSetGroups: [
      {
        id: 'g1',
        plannedExerciseId: 'pe1',
        position: 0,
        setCount: 1,
        reps: 1,
        intensityKind: 'rpe',
        intensityValue: 8,
        load: { kind: 'none' },
      },
      { id: 'g2', plannedExerciseId: 'pe1', position: 1, setCount: 4, reps: 4, load: { kind: 'relative', value: -10 } },
      { id: 'g3', plannedExerciseId: 'pe1', position: 2, setCount: 3, reps: 5, load: { kind: 'percent', value: 80 } },
    ],
    settings: [{ key: 'app', value: { defaultIntensityKind: 'rir', weightStepKg: 2.5, competition: { name: 'DM', date: '2027-03-20', blocks: [{ id: 'b1', name: 'Volym', weeks: 4 }] } } }],
  };
}

function roundTrip(data: ExportData) {
  const text = serializeExportFile(createExportFile(data, new Date('2026-12-12T10:00:00Z')));
  return parseExportFile(text);
}

describe('export → import', () => {
  it('ger exakt samma data tillbaka', () => {
    const data = sampleData();
    const result = roundTrip(data);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.file.data).toStrictEqual(data);
  });

  it('fungerar även med en helt tom databas', () => {
    const empty: ExportData = {
      exercises: [],
      workouts: [],
      workoutExercises: [],
      sets: [],
      programs: [],
      programDays: [],
      plannedExercises: [],
      plannedSetGroups: [],
      settings: [],
    };
    const result = roundTrip(empty);
    expect(result.ok && result.file.data).toStrictEqual(empty);
  });

  it('bevarar svenska tecken och decimaler', () => {
    const result = roundTrip(sampleData());
    expect(result.ok && result.file.data.workouts[0]?.notes).toBe('Kändes tungt – sov dåligt');
    expect(result.ok && result.file.data.sets[1]?.weightKg).toBe(182.5);
  });

  it('märker filen med format och version', () => {
    const file = createExportFile(sampleData(), new Date('2026-12-12T10:00:00Z'));
    expect(file.format).toBe(EXPORT_FORMAT_ID);
    expect(file.formatVersion).toBe(CURRENT_EXPORT_VERSION);
    expect(file.exportedAt).toBe('2026-12-12T10:00:00.000Z');
  });
});

describe('äldre format', () => {
  it('uppgraderar en fil i format 1 (med kategorier) till nuvarande format', () => {
    const data = sampleData();
    const v1 = {
      format: EXPORT_FORMAT_ID,
      formatVersion: 1,
      exportedAt: '2026-12-12T10:00:00.000Z',
      data: {
        ...data,
        exercises: data.exercises.map((e, i) => ({ ...e, category: i === 0 ? 'squat' : 'bench' })),
      },
    };
    const result = parseExportFile(JSON.stringify(v1));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.file.formatVersion).toBe(CURRENT_EXPORT_VERSION);
      expect(result.file.data).toStrictEqual(data);
    }
  });
});

describe('validering vid import', () => {
  const withData = (mutate: (d: ExportData) => void) => {
    const data = sampleData();
    mutate(data);
    return serializeExportFile(createExportFile(data));
  };

  it('avvisar text som inte är JSON', () => {
    const r = parseExportFile('inte json');
    expect(r).toEqual({ ok: false, errors: ['Filen är inte giltig JSON.'] });
  });

  it('avvisar JSON från något annat program', () => {
    const r = parseExportFile(JSON.stringify({ hello: 'world' }));
    expect(r.ok).toBe(false);
  });

  it('avvisar filer från en nyare version av appen', () => {
    const file = { ...createExportFile(sampleData()), formatVersion: CURRENT_EXPORT_VERSION + 1 };
    const r = parseExportFile(JSON.stringify(file));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/nyare version/);
  });

  it('avvisar fel datatyper', () => {
    const r = parseExportFile(
      withData((d) => {
        (d.sets[0] as { reps: unknown }).reps = 'fem';
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/^data\.sets\.0\.reps/);
  });

  it('avvisar ogiltiga RPE/RIR-värden', () => {
    const r = parseExportFile(
      withData((d) => {
        d.sets[2]!.intensityValue = 2.5; // RIR i halvsteg är inte tillåtet
      }),
    );
    expect(r.ok).toBe(false);
  });

  it('godtar en vald skala utan värde, men inte ett värde utan skala', () => {
    const ok = parseExportFile(
      withData((d) => {
        d.sets[0]!.intensityKind = 'rir';
      }),
    );
    expect(ok.ok).toBe(true);
    const bad = parseExportFile(
      withData((d) => {
        d.sets[0]!.intensityValue = 8;
      }),
    );
    expect(bad.ok).toBe(false);
  });

  it('avvisar trasiga referenser', () => {
    const r = parseExportFile(
      withData((d) => {
        d.sets[0]!.workoutExerciseId = 'finns-inte';
      }),
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.join('\n')).toMatch(/finns-inte/);
  });

  it('avvisar dubbletter av id', () => {
    const r = parseExportFile(
      withData((d) => {
        d.exercises[1]!.id = d.exercises[0]!.id;
      }),
    );
    expect(r.ok).toBe(false);
  });

  it('avvisar mer än ett aktivt program', () => {
    const r = parseExportFile(
      withData((d) => {
        d.programs.push({ ...d.programs[0]!, id: 'p2' });
      }),
    );
    expect(r.ok).toBe(false);
  });

  it('avvisar ogiltiga appinställningar', () => {
    const r = parseExportFile(
      withData((d) => {
        d.settings[0]!.value = { defaultIntensityKind: 'procent' };
      }),
    );
    expect(r.ok).toBe(false);
  });
});
