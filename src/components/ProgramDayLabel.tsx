/** Visar "Block 1 · Dag 3 – Tung böj" för pass som startats från ett program. */
import { useLiveQuery } from 'dexie-react-hooks';
import { getProgramDayLabel } from '../db/repositories/programs';
import type { Workout } from '../domain/types';

export function ProgramDayLabel({ workout }: { workout: Workout }) {
  const { programId, programDayNumber } = workout;
  const label = useLiveQuery(
    async () => (programId && programDayNumber ? getProgramDayLabel(programId, programDayNumber) : null),
    [programId, programDayNumber],
  );
  if (!label) return null;
  return <div className="program-label">{label}</div>;
}
