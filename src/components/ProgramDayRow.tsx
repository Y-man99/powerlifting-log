/** En dag i programmets veckovy: "Dag 3 · ons 16/12 – Tung böj". */
import { Link } from 'react-router';
import type { ProgramDayDetail } from '../db/repositories/programs';
import { dateForDay, dayStatus, formatShortDate, type DayStatus } from '../domain/schedule';

const STATUS_BADGE: Partial<Record<DayStatus, { label: string; className: string }>> = {
  done: { label: 'Gjord', className: 'success' },
  today: { label: 'Idag', className: 'accent' },
  missed: { label: 'Ej gjord', className: 'warning' },
};

interface Props {
  programId: string;
  detail: ProgramDayDetail;
  startDate: string | undefined;
  today: string;
}

export function ProgramDayRow({ programId, detail, startDate, today }: Props) {
  const { day, isRest, exercises, doneWorkouts } = detail;
  const status = dayStatus({ dayNumber: day.dayNumber, isRest, isDone: doneWorkouts.length > 0 }, startDate, today);
  const badge = STATUS_BADGE[status];

  return (
    <Link to={`/program/${programId}/dag/${day.id}`} className={`list-item day-row ${status}`}>
      <div className="list-item-main">
        <span className="list-item-title">
          Dag {day.dayNumber}
          {startDate && <span className="muted"> · {formatShortDate(dateForDay(startDate, day.dayNumber))}</span>}
          {day.name && <> – {day.name}</>}
        </span>
        <span className="list-item-sub">
          {isRest ? 'Vila' : exercises.map((e) => e.exercise?.name ?? 'Okänd övning').join(', ')}
        </span>
      </div>
      {badge && <span className={`badge ${badge.className}`}>{badge.label}</span>}
      <span className="chevron">›</span>
    </Link>
  );
}
