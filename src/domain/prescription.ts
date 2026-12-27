/**
 * Planerade set ("3 × 5 @ RPE 8", "1 @ RPE 8, sedan 4 × 4 @ −10 %").
 *
 * En planerad övning består av en eller flera grupper. Varje grupp är
 * antal set × reps, valfri RPE/RIR och valfri vikt:
 *  - kg:       fast vikt
 *  - percent:  "80 %" – du bestämmer själv vad det är procent av
 *  - relative: procent i förhållande till föregående grupps vikt (backoff-set)
 */
import { compact } from './compact';
import { formatNumber } from './format';
import { formatIntensity } from './intensity';
import type { PlannedLoad, PlannedSetGroup, PlannedSnapshot, WorkoutSet } from './types';

/** "100 kg", "80 %", "−10 %" eller tom sträng. */
export function formatLoad(load: PlannedLoad): string {
  switch (load.kind) {
    case 'none':
      return '';
    case 'kg':
      return `${formatNumber(load.value)} kg`;
    case 'percent':
      return `${formatNumber(load.value)} %`;
    case 'relative':
      return `${load.value > 0 ? '+' : load.value < 0 ? '−' : '±'}${formatNumber(Math.abs(load.value))} %`;
  }
}

/** "8" eller "8–10". */
export function formatRange(min: number, max: number | undefined): string {
  return max !== undefined && max > min ? `${min}–${max}` : `${min}`;
}

/** "3 × 5 @ RPE 8 · 100 kg" eller "3–4 × 8–10 @ RPE 8" */
export function formatSetGroup(
  group: Pick<
    PlannedSetGroup,
    'setCount' | 'setCountMax' | 'reps' | 'repsMax' | 'intensityKind' | 'intensityValue' | 'load'
  >,
  /** Unilateral övning: antalet set gäller varje sida. */
  perSide = false,
): string {
  const parts = [`${formatRange(group.setCount, group.setCountMax)} × ${formatRange(group.reps, group.repsMax)}`];
  if (group.intensityKind !== undefined && group.intensityValue !== undefined) {
    parts[0] += ` @ ${formatIntensity(group.intensityKind, group.intensityValue)}`;
  }
  const load = formatLoad(group.load);
  if (load) parts.push(load);
  if (perSide) parts.push('per sida');
  return parts.join(' · ');
}

/** Kort beskrivning av planen för ett enskilt set: "5 @ RPE 8 · 80 %". */
export function formatPlannedSnapshot(p: PlannedSnapshot): string {
  const parts: string[] = [];
  let head = p.reps !== undefined ? formatRange(p.reps, p.repsMax) : '';
  if (p.intensityKind !== undefined && p.intensityValue !== undefined) {
    head += `${head ? ' ' : ''}@ ${formatIntensity(p.intensityKind, p.intensityValue)}`;
  }
  if (head) parts.push(head);
  if (p.weightKg !== undefined) parts.push(`${formatNumber(p.weightKg)} kg`);
  if (p.percent !== undefined) parts.push(`${formatNumber(p.percent)} %`);
  if (p.relativePercent !== undefined) parts.push(formatLoad({ kind: 'relative', value: p.relativePercent }));
  return parts.join(' · ');
}

/** Avrundar till närmaste steg (t.ex. 2,5 kg) utan flyttalsfel. */
export function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(Math.round(value / step) * step * 1000) / 1000;
}

/** Vikt relativt en annan vikt, avrundad: applyRelative(180, −10) → 162,5. */
export function applyRelative(baseKg: number, percent: number, step = 2.5): number {
  return roundToStep(baseKg * (1 + percent / 100), step);
}

export type ExpandedSet = Pick<WorkoutSet, 'weightKg' | 'reps' | 'intensityKind' | 'intensityValue'> & {
  planned: PlannedSnapshot;
};

/**
 * Gör om planens grupper till enskilda set. Varje set får en kopia av planen
 * (`planned`) och samma värden ifyllda som förslag.
 *
 * Intervall: vid 3–4 set skapas 3 set (lägg till det fjärde med "+ Set" om
 * du orkar), och vid 8–10 reps föreslås 8 reps.
 */
export function expandSetGroups(groups: readonly PlannedSetGroup[]): ExpandedSet[] {
  const sorted = [...groups].sort((a, b) => a.position - b.position);
  const out: ExpandedSet[] = [];
  sorted.forEach((g, groupIndex) => {
    const planned = compact<PlannedSnapshot>({
      group: groupIndex,
      reps: g.reps,
      repsMax: g.repsMax,
      weightKg: g.load.kind === 'kg' ? g.load.value : undefined,
      percent: g.load.kind === 'percent' ? g.load.value : undefined,
      relativePercent: g.load.kind === 'relative' ? g.load.value : undefined,
      intensityKind: g.intensityKind,
      intensityValue: g.intensityValue,
    });
    for (let i = 0; i < g.setCount; i++) {
      out.push(
        compact<ExpandedSet>({
          reps: g.reps,
          weightKg: planned.weightKg,
          intensityKind: g.intensityKind,
          intensityValue: g.intensityValue,
          planned,
        }),
      );
    }
  });
  return out;
}

type RelativeSet = Pick<WorkoutSet, 'id' | 'position' | 'weightKg' | 'completedAt' | 'planned' | 'side'>;

/**
 * Räknar om vikten på backoff-set ("−10 %") utifrån föregående grupps vikt.
 *
 * - Bara set som inte är avbockade ändras.
 * - Bara grupper EFTER `changedGroup` räknas om, så att ett backoff-set som du
 *   själv har ändrat inte skrivs över av sig självt.
 * - Basen är vikten på det sista setet (med vikt) i föregående grupp.
 * - Unilaterala övningar räknas var sida för sig.
 *
 * Returnerar de set som ska få ny vikt.
 */
export function recomputeRelativeWeights(
  sets: readonly RelativeSet[],
  changedGroup: number,
  step: number,
): { id: string; weightKg: number }[] {
  const sides = new Set(sets.map((s) => s.side));
  return [...sides].flatMap((side) =>
    recomputeOneSide(
      sets.filter((s) => s.side === side),
      changedGroup,
      step,
    ),
  );
}

function recomputeOneSide(
  sets: readonly RelativeSet[],
  changedGroup: number,
  step: number,
): { id: string; weightKg: number }[] {
  const sorted = [...sets].sort((a, b) => a.position - b.position);
  const weights = new Map(sorted.map((s) => [s.id, s.weightKg]));
  const changes: { id: string; weightKg: number }[] = [];
  const groups = [...new Set(sorted.map((s) => s.planned?.group).filter((g): g is number => g !== undefined))].sort(
    (a, b) => a - b,
  );

  for (const group of groups) {
    if (group <= changedGroup) continue;
    const base = sorted
      .filter((s) => s.planned?.group === group - 1 && weights.get(s.id) !== undefined)
      .at(-1);
    const baseWeight = base ? weights.get(base.id) : undefined;
    if (baseWeight === undefined) continue;
    for (const s of sorted) {
      const rel = s.planned?.relativePercent;
      if (s.planned?.group !== group || rel === undefined || s.completedAt !== undefined) continue;
      const next = applyRelative(baseWeight, rel, step);
      if (next !== weights.get(s.id)) {
        weights.set(s.id, next);
        changes.push({ id: s.id, weightKg: next });
      }
    }
  }
  return changes;
}

export interface Range {
  min: number;
  /** Saknas = inget intervall, bara `min`. */
  max?: number;
}

/**
 * Ändrar ena änden av ett intervall och håller det giltigt (minst 1, och
 * max alltid större än min). Höjs min förbi max flyttas max med.
 */
export function adjustRange(range: Range, end: 'min' | 'max', delta: number): Range {
  if (end === 'min') {
    const min = Math.max(1, range.min + delta);
    if (range.max === undefined) return { min };
    return { min, max: Math.max(range.max, min + 1) };
  }
  if (range.max === undefined) return { min: range.min };
  return { min: range.min, max: Math.max(range.min + 1, range.max + delta) };
}

/** Slår på intervall (8 → 8–10) eller av (8–10 → 8). */
export function toggleRange(range: Range, width: number): Range {
  return range.max === undefined ? { min: range.min, max: range.min + Math.max(1, width) } : { min: range.min };
}

/** Flyttar hela intervallet: 8–10 → 9–11. Aldrig under 1. */
export function shiftRange(range: Range, delta: number): Range {
  const min = Math.max(1, range.min + delta);
  return range.max === undefined ? { min } : { min, max: range.max + min - range.min };
}
