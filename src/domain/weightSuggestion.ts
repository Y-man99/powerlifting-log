/**
 * Viktförslag från RPE: planen säger 3 reps @ RPE 8, och ditt e1RM säger
 * vilken vikt det motsvarar. Samma RPE-tabell som i e1rm.ts, fast baklänges.
 */
import { percentOfOneRm, setOneRm } from './e1rm';
import { formatNumber } from './format';
import { toRpe } from './intensity';
import { applyRelative, roundToStep } from './prescription';
import { SIDE_SHORT, SIDES, setsForSide, sidesFor } from './sides';
import type { PlannedSetGroup, SetSide, WorkoutSet } from './types';

const DAY = 86_400_000;
/** e1RM hämtas från så här många dagar, så att förslagen följer dagsformen. */
const RECENT_DAYS = 28;
/** Över så här många effektiva reps är e1RM osäkert och används bara i nödfall. */
const RELIABLE_REPS = 12;

export interface OneRmSource {
  e1rm: number;
  /** Setet som gav e1RM, och när det gjordes. */
  set: WorkoutSet;
  startedAt: number;
}

/**
 * Ditt aktuella e1RM: det bästa setet de senaste fyra veckorna före `before`.
 * Finns inget så färskt används det senaste tillfället.
 */
export function currentOneRm(
  occasions: readonly { startedAt: number; sets: readonly WorkoutSet[] }[],
  before: number,
  side?: SetSide,
): OneRmSource | undefined {
  const earlier = occasions
    .filter((o) => o.startedAt < before && o.sets.some((s) => setOneRm(s) !== undefined))
    .sort((a, b) => b.startedAt - a.startedAt);
  const recent = earlier.filter((o) => o.startedAt >= before - RECENT_DAYS * DAY);
  const used = recent.length > 0 ? recent : earlier.slice(0, 1);

  const startedAtOf = new Map(used.flatMap((o) => o.sets.map((s) => [s, o.startedAt] as const)));
  const candidates = setsForSide(
    used.flatMap((o) => o.sets),
    side,
  ).flatMap((set) => {
    const e1rm = setOneRm(set);
    return e1rm === undefined ? [] : [{ e1rm, set, startedAt: startedAtOf.get(set)! }];
  });
  const reliable = candidates.filter(({ set }) => (set.reps ?? 0) + 10 - (set.rpe ?? 10) <= RELIABLE_REPS);
  return (reliable.length > 0 ? reliable : candidates).reduce<OneRmSource | undefined>(
    (best, c) => (best && best.e1rm >= c.e1rm ? best : c),
    undefined,
  );
}

/** Vikten som motsvarar `reps` @ `rpe`, avrundad till viktsteget. */
export function suggestWeight(e1rm: number, reps: number, rpe: number, step: number): number {
  return roundToStep((e1rm * percentOfOneRm(reps + 10 - rpe)) / 100, step);
}

/**
 * Föreslagen vikt för varje rad i planen. Rader med egen vikt (kg eller %) får
 * inget förslag. Relativa rader räknas från raden före. Vid ett intervall
 * (8–10 reps) gäller förslaget det lägre antalet, precis som i passet.
 */
export function suggestGroupWeights(
  groups: readonly PlannedSetGroup[],
  e1rm: number | undefined,
  step: number,
): (number | undefined)[] {
  let previous: number | undefined;
  return groups.map((g) => {
    if (g.load.kind === 'kg') {
      previous = g.load.value;
      return undefined;
    }
    let weight: number | undefined;
    if (g.load.kind === 'relative') {
      weight = previous === undefined ? undefined : applyRelative(previous, g.load.value, step);
    } else if (g.load.kind === 'none' && e1rm !== undefined && g.intensityKind && g.intensityValue !== undefined) {
      weight = suggestWeight(e1rm, g.reps, toRpe(g.intensityKind, g.intensityValue), step);
    }
    previous = weight;
    return weight;
  });
}

/** Aktuellt e1RM per sida. `both` används för vanliga övningar. */
export type OneRms = Record<SetSide | 'both', OneRmSource | undefined>;

/** Förslagen som text per rad: "≈ 142,5 kg", eller "≈ V 22,5 / H 20 kg" om sidorna skiljer sig. */
export function formatGroupSuggestions(
  groups: readonly PlannedSetGroup[],
  oneRms: OneRms | undefined,
  unilateral: boolean | undefined,
  step: number,
): (string | undefined)[] {
  if (!oneRms) return groups.map(() => undefined);
  const perSide = sidesFor(unilateral).map((side) => suggestGroupWeights(groups, oneRms[side ?? 'both']?.e1rm, step));
  return groups.map((_, i) => {
    const weights = perSide.map((w) => w[i]);
    const [first] = weights;
    if (weights.every((w) => w === first)) return first === undefined ? undefined : `≈ ${formatNumber(first)} kg`;
    const parts = SIDES.map((side, s) => `${SIDE_SHORT[side]} ${weights[s] === undefined ? '–' : formatNumber(weights[s])}`);
    return `≈ ${parts.join(' / ')} kg`;
  });
}
