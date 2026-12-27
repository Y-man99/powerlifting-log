/**
 * Datamodellen beskriven som Zod-scheman.
 *
 * Schemana är "source of truth" för typerna (se types.ts) och används för att
 * validera importerade filer innan något skrivs till databasen.
 *
 * Konventioner:
 * - Alla id:n är UUID-strängar (se ids.ts). Det gör att data från olika enheter
 *   aldrig krockar, vilket underlättar en eventuell framtida synk/sammanslagning.
 * - Tidpunkter lagras som millisekunder sedan 1970 (UTC), t.ex. Date.now().
 * - Kalenderdatum (utan klockslag) lagras som 'YYYY-MM-DD'.
 * - Vikter lagras alltid i kg.
 * - Valfria fält utelämnas helt i stället för att sättas till undefined/null.
 */
import { z } from 'zod';
import { isValidIntensity } from './intensity';

const id = z.string().min(1);
const timestamp = z.number().int().nonnegative();
const position = z.number().int().nonnegative();
const kg = z.number().nonnegative().finite();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Datum måste ha formatet ÅÅÅÅ-MM-DD');

export const intensityKindSchema = z.enum(['rpe', 'rir']);

/**
 * Kontrollerar att intensitetsvärdet passar till vald skala (RPE eller RIR).
 * En skala utan värde är tillåten (setet "använder RIR" men inget värde är ifyllt än),
 * men ett värde utan skala är det inte.
 */
function intensityCheck(
  value: { intensityKind?: 'rpe' | 'rir'; intensityValue?: number },
  ctx: z.RefinementCtx,
) {
  const { intensityKind, intensityValue } = value;
  if (intensityValue === undefined) return;
  if (intensityKind === undefined) {
    ctx.addIssue({ code: 'custom', message: 'intensityValue kräver att intensityKind anges' });
    return;
  }
  if (!isValidIntensity(intensityKind, intensityValue)) {
    ctx.addIssue({ code: 'custom', message: `Ogiltigt ${intensityKind.toUpperCase()}-värde: ${intensityValue}` });
  }
}

// ---------------------------------------------------------------------------
// Övningar
// ---------------------------------------------------------------------------

export const exerciseSchema = z.object({
  id,
  name: z.string().min(1),
  note: z.string().optional(),
  /** En sida i taget: varje set loggas separat för vänster och höger. */
  unilateral: z.boolean().optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

// ---------------------------------------------------------------------------
// Pass och set
// ---------------------------------------------------------------------------

export const workoutSchema = z.object({
  id,
  startedAt: timestamp,
  /** Saknas = passet pågår fortfarande. */
  endedAt: timestamp.optional(),
  notes: z.string().optional(),
  bodyweightKg: kg.optional(),
  /** Satt om passet startades från ett program (fas 2). */
  programId: id.optional(),
  programDayNumber: z.number().int().positive().optional(),
});

export const workoutExerciseSchema = z.object({
  id,
  workoutId: id,
  exerciseId: id,
  position,
  notes: z.string().optional(),
  /** Satt om övningen kom från ett planerat pass (fas 2). */
  plannedExerciseId: id.optional(),
  /** Vald dag på "Förra"-raden (0 = måndag). Saknas = appen väljer själv. */
  compareWeekday: z.number().int().min(0).max(6).optional(),
});

/**
 * Kopia av det som var planerat för setet. Kopieras in när ett planerat pass
 * startas, så att jämförelsen planerat/utfört står kvar även om programmet
 * ändras i efterhand.
 */
export const plannedSnapshotSchema = z
  .object({
    /** Vilken grupp i planen setet kom från (0 = första raden, t.ex. toppsetet). */
    group: z.number().int().nonnegative().optional(),
    reps: z.number().int().nonnegative().optional(),
    /** Övre gräns om planen var ett intervall (8–10 reps). */
    repsMax: z.number().int().positive().optional(),
    weightKg: kg.optional(),
    /** Fri procentsats, t.ex. 80 för "80 %". Vad den är procent av bestämmer du själv. */
    percent: z.number().finite().optional(),
    /** Vikt relativt föregående grupp, t.ex. −10 för "−10 %". */
    relativePercent: z.number().finite().optional(),
    intensityKind: intensityKindSchema.optional(),
    intensityValue: z.number().optional(),
  })
  .superRefine(intensityCheck);

/** Sida för set i unilaterala övningar. */
export const setSideSchema = z.enum(['left', 'right']);

export const workoutSetSchema = z
  .object({
    id,
    workoutExerciseId: id,
    position,
    /** Bara för unilaterala övningar. Saknas = båda sidorna samtidigt. */
    side: setSideSchema.optional(),
    weightKg: kg.optional(),
    reps: z.number().int().nonnegative().optional(),
    /** Vilken skala du använde för just det här setet. */
    intensityKind: intensityKindSchema.optional(),
    /** Värdet som du matade in, i den skalan. */
    intensityValue: z.number().optional(),
    /** Normaliserat till RPE (RIR omräknas som 10 − RIR) så att historiken går att jämföra. */
    rpe: z.number().optional(),
    /** Kryssa ur för t.ex. uppvärmningsset som inte ska räknas i volymen. */
    countsInVolume: z.boolean(),
    /** Saknas = setet är inte avbockat (t.ex. ett förslag från planen). */
    completedAt: timestamp.optional(),
    planned: plannedSnapshotSchema.optional(),
  })
  .superRefine(intensityCheck);

// ---------------------------------------------------------------------------
// Program (används från fas 2, men finns i schemat från början)
// ---------------------------------------------------------------------------

export const programSchema = z.object({
  id,
  name: z.string().min(1),
  notes: z.string().optional(),
  /** Datum då dag 1 infaller. Dag N infaller N − 1 dagar senare. */
  startDate: isoDate.optional(),
  isActive: z.boolean(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const programDaySchema = z.object({
  id,
  programId: id,
  /** 1, 2, 3 … En dag utan övningar är en vilodag. */
  dayNumber: z.number().int().positive(),
  name: z.string().optional(),
  notes: z.string().optional(),
});

export const plannedExerciseSchema = z.object({
  id,
  programDayId: id,
  exerciseId: id,
  position,
  notes: z.string().optional(),
});

/**
 * Hur vikten för en grupp planerade set anges:
 * - none:     ingen vikt anges (styrs t.ex. av RPE)
 * - kg:       fast vikt
 * - percent:  "80 %" – du bestämmer själv vad det är procent av
 * - relative: procent i förhållande till föregående grupps vikt, t.ex. −10
 */
export const plannedLoadSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('none') }),
  z.object({ kind: z.literal('kg'), value: kg }),
  z.object({ kind: z.literal('percent'), value: z.number().positive().finite() }),
  z.object({ kind: z.literal('relative'), value: z.number().finite() }),
]);

export const plannedSetGroupSchema = z
  .object({
    id,
    plannedExerciseId: id,
    position,
    setCount: z.number().int().positive(),
    /** Valfritt intervall: setCount–setCountMax set, t.ex. 3–4. */
    setCountMax: z.number().int().positive().optional(),
    reps: z.number().int().positive(),
    /** Valfritt intervall: reps–repsMax, t.ex. 8–10. */
    repsMax: z.number().int().positive().optional(),
    intensityKind: intensityKindSchema.optional(),
    intensityValue: z.number().optional(),
    load: plannedLoadSchema,
  })
  .superRefine(intensityCheck)
  .superRefine((g, ctx) => {
    if (g.setCountMax !== undefined && g.setCountMax <= g.setCount) {
      ctx.addIssue({ code: 'custom', message: 'setCountMax måste vara större än setCount' });
    }
    if (g.repsMax !== undefined && g.repsMax <= g.reps) {
      ctx.addIssue({ code: 'custom', message: 'repsMax måste vara större än reps' });
    }
  });

// ---------------------------------------------------------------------------
// Inställningar
// ---------------------------------------------------------------------------

/** Ett träningsblock före tävlingen. Datumen räknas ut från tävlingsdagen. */
export const trainingBlockSchema = z.object({
  id,
  name: z.string().min(1),
  weeks: z.number().int().min(1),
});

export const competitionSchema = z.object({
  name: z.string().optional(),
  date: isoDate,
  /** I ordning. Det sista blocket slutar på tävlingsdagen. */
  blocks: z.array(trainingBlockSchema),
});

/**
 * Appens inställningar. Alla fält har standardvärden, så nya inställningar kan
 * läggas till senare utan databasmigrering: saknade fält fylls i automatiskt.
 */
export const appSettingsSchema = z.object({
  defaultIntensityKind: intensityKindSchema.default('rpe'),
  /** Steg för −/+ på vikten under ett pass. */
  weightStepKg: z.number().positive().default(2.5),
  /** "Förra gången" = samma veckodag om den finns, annars det senaste passet. */
  lastFromSameWeekday: z.boolean().default(true),
  /** Räkna ut vikten från e1RM när planen anger reps och RPE men ingen vikt. */
  suggestWeightFromRpe: z.boolean().default(true),
  /** Nästa tävling, om en är inlagd. */
  competition: competitionSchema.optional(),
});

/** En rad i settings-tabellen. Appens inställningar ligger under nyckeln 'app'. */
export const settingRowSchema = z.object({
  key: z.string().min(1),
  value: z.unknown(),
});
