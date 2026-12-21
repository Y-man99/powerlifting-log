/**
 * Fliken Analys: e1RM över tid, volym per vecka och personliga rekord för
 * en övning i taget. Laddas först när fliken öppnas (Recharts är stort).
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '../components/PageHeader';
import { listExercisesWithHistory, loadExerciseHistory } from '../db/repositories/analysis';
import { e1rmSeries, repRecords, weeklyVolume, type E1rmPoint, type WeekVolume } from '../domain/analysis';
import { roundOneRm } from '../domain/e1rm';
import { formatDate, formatNumber, formatVolume } from '../domain/format';
import { formatSetCompact } from '../domain/setFormat';
import { SIDE_LABEL } from '../domain/sides';
import { useNow } from '../hooks/useNow';

const PERIODS = [
  { key: '3m', label: '3 mån', days: 91 },
  { key: '6m', label: '6 mån', days: 182 },
  { key: '1y', label: '1 år', days: 365 },
  { key: 'all', label: 'Allt', days: Infinity },
] as const;
type PeriodKey = (typeof PERIODS)[number]['key'];

const DAY = 86_400_000;

/** Diagrammens färger hämtas från CSS-variablerna, så att mörkt/ljust tema följer med. */
function chartColors() {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    mark: read('--chart', '#d98a10'),
    grid: read('--border', '#2c313b'),
    text: read('--text-muted', '#9ba3b1'),
    surface: read('--surface', '#181b21'),
  };
}

const shortDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};
const shortWeek = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d}/${m}`;
};

export function AnalysisPage() {
  const exercises = useLiveQuery(listExercisesWithHistory);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodKey>('6m');
  const now = useNow(60_000);

  const exerciseId = chosenId ?? exercises?.[0]?.id ?? null;
  const history = useLiveQuery(async () => (exerciseId ? loadExerciseHistory(exerciseId) : []), [exerciseId]);

  if (exercises === undefined) return null;
  if (exercises.length === 0) {
    return (
      <>
        <PageHeader title="Analys" large />
        <div className="card empty">
          Här visas e1RM, volym och rekord när du har loggat några pass. <Link to="/">Starta ett pass</Link>
        </div>
      </>
    );
  }

  const days = PERIODS.find((p) => p.key === period)?.days ?? Infinity;
  const inPeriod = (history ?? []).filter((h) => days === Infinity || h.startedAt >= now - days * DAY);
  const series = e1rmSeries(inPeriod);
  const volume = weeklyVolume(inPeriod);
  // Rekord gäller alltid hela historiken, oavsett vald period.
  const records = repRecords(history ?? [], 10);
  const allTime = e1rmSeries(history ?? []);
  const best = allTime.reduce<E1rmPoint | undefined>((b, p) => (!b || p.e1rm > b.e1rm ? p : b), undefined);
  const latest = allTime.at(-1);
  const colors = chartColors();

  return (
    <>
      <PageHeader title="Analys" large />
      <div className="stack">
        <div className="week-tabs" role="tablist" aria-label="Övning">
          {exercises.map((e) => (
            <button key={e.id} type="button" role="tab" aria-pressed={e.id === exerciseId} onClick={() => setChosenId(e.id)}>
              {e.name}
            </button>
          ))}
        </div>

        <div className="stat-tiles">
          <div className="card stat-tile">
            <span className="small muted">Bästa e1RM</span>
            <strong>{best ? `${formatNumber(roundOneRm(best.e1rm), 1)} kg` : '–'}</strong>
            {best && (
              <span className="small muted">
                {formatSetCompact(best.set)} · {formatDate(best.startedAt)}
              </span>
            )}
          </div>
          <div className="card stat-tile">
            <span className="small muted">Senaste e1RM</span>
            <strong>{latest ? `${formatNumber(roundOneRm(latest.e1rm), 1)} kg` : '–'}</strong>
            {latest && (
              <span className="small muted">
                {formatSetCompact(latest.set)} · {formatDate(latest.startedAt)}
              </span>
            )}
          </div>
        </div>

        <div className="segmented" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" aria-pressed={p.key === period} onClick={() => setPeriod(p.key)}>
              {p.label}
            </button>
          ))}
        </div>

        <section className="card">
          <h2 className="chart-title">e1RM per pass</h2>
          {series.length === 0 ? (
            <p className="muted small">Inga avbockade set under perioden.</p>
          ) : (
            <>
              <div className="chart" aria-hidden>
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis
                      dataKey="startedAt"
                      type="number"
                      scale="time"
                      domain={['dataMin', 'dataMax']}
                      tickFormatter={shortDate}
                      tick={{ fill: colors.text, fontSize: 12 }}
                      stroke={colors.grid}
                      tickLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      domain={['auto', 'auto']}
                      tickFormatter={(v: number) => formatNumber(v, 0)}
                      tick={{ fill: colors.text, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        const p = payload?.[0]?.payload as E1rmPoint | undefined;
                        if (!active || !p) return null;
                        return (
                          <div className="chart-tooltip">
                            <strong>{formatNumber(roundOneRm(p.e1rm), 1)} kg</strong>
                            <span>{formatSetCompact(p.set)}</span>
                            <span className="muted">{formatDate(p.startedAt)}</span>
                          </div>
                        );
                      }}
                      cursor={{ stroke: colors.text, strokeDasharray: '3 3' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="e1rm"
                      stroke={colors.mark}
                      strokeWidth={2}
                      dot={{ r: 4, fill: colors.mark, stroke: colors.surface, strokeWidth: 2 }}
                      activeDot={{ r: 6, fill: colors.mark, stroke: colors.surface, strokeWidth: 2 }}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <details className="chart-table">
                <summary>Visa som tabell</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Datum</th>
                      <th>Set</th>
                      <th>e1RM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...series].reverse().map((p) => (
                      <tr key={p.workoutId}>
                        <td>
                          <Link to={`/historik/${p.workoutId}`}>{formatDate(p.startedAt)}</Link>
                        </td>
                        <td>{formatSetCompact(p.set)}</td>
                        <td>{formatNumber(roundOneRm(p.e1rm), 1)} kg</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </section>

        <section className="card">
          <h2 className="chart-title">Volym per vecka</h2>
          {volume.length === 0 ? (
            <p className="muted small">Ingen volym under perioden.</p>
          ) : (
            <>
              <div className="chart" aria-hidden>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={volume} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                    <CartesianGrid vertical={false} stroke={colors.grid} />
                    <XAxis
                      dataKey="week"
                      tickFormatter={shortWeek}
                      tick={{ fill: colors.text, fontSize: 12 }}
                      stroke={colors.grid}
                      tickLine={false}
                      minTickGap={16}
                    />
                    <YAxis
                      domain={[0, 'auto']}
                      tickFormatter={(v: number) => (v >= 1000 ? `${formatNumber(v / 1000, 2)} t` : formatNumber(v, 0))}
                      tick={{ fill: colors.text, fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      width={44}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        const w = payload?.[0]?.payload as WeekVolume | undefined;
                        if (!active || !w) return null;
                        return (
                          <div className="chart-tooltip">
                            <strong>{formatVolume(w.volumeKg)}</strong>
                            <span>{w.sets} set</span>
                            <span className="muted">Veckan från {shortWeek(w.week)}</span>
                          </div>
                        );
                      }}
                      cursor={{ fill: colors.grid, opacity: 0.4 }}
                    />
                    <Bar dataKey="volumeKg" fill={colors.mark} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <details className="chart-table">
                <summary>Visa som tabell</summary>
                <table>
                  <thead>
                    <tr>
                      <th>Vecka från</th>
                      <th>Set</th>
                      <th>Volym</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...volume].reverse().map((w) => (
                      <tr key={w.week}>
                        <td>{shortWeek(w.week)}</td>
                        <td>{w.sets}</td>
                        <td>{formatVolume(w.volumeKg)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
        </section>

        <section className="card">
          <h2 className="chart-title">Personliga rekord</h2>
          <p className="small muted" style={{ marginTop: 0 }}>
            Tyngsta vikt för minst så många reps, under hela historiken.
          </p>
          {records.length === 0 ? (
            <p className="muted small">Inga rekord än.</p>
          ) : (
            <table className="records">
              <tbody>
                {records.map((r) => (
                  <tr key={r.reps}>
                    <th>{r.reps} RM</th>
                    <td>
                      <strong>{formatNumber(r.weightKg)} kg</strong>
                      {r.actualReps > r.reps && <span className="muted"> ({r.actualReps} reps)</span>}
                      {r.side && <span className="muted"> {SIDE_LABEL[r.side]}</span>}
                    </td>
                    <td>
                      <Link to={`/historik/${r.workoutId}`}>{formatDate(r.startedAt)}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <p className="small muted">
          e1RM räknas med RPE-tabellen: reps + reps i reserv. Set utan RPE räknas som RPE 10. Bara avbockade set räknas.
        </p>
      </div>
    </>
  );
}
