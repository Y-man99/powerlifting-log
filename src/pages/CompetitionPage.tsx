/**
 * Tävlingsplanering: hur många veckor det är kvar, och block med valfri längd
 * som läggs baklänges från tävlingsdatumet. Allt sparas direkt.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Dialog } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { getSettings, removeCompetition, updateCompetition } from '../db/repositories/settings';
import {
  availableWeeks,
  currentBlock,
  formatTimeUntil,
  formatWeeks,
  MAX_BLOCK_WEEKS,
  MAX_BLOCKS,
  scheduleBlocks,
  timeUntil,
  totalWeeks,
} from '../domain/competition';
import { newId } from '../domain/ids';
import { daysBetween, formatShortDate } from '../domain/schedule';
import type { Competition, TrainingBlock } from '../domain/types';
import { useToday } from '../hooks/useToday';

export function CompetitionPage() {
  const settings = useLiveQuery(getSettings);
  if (!settings) return null; // laddar
  return (
    <>
      <PageHeader title="Tävling" backTo="/mer" />
      <CompetitionView competition={settings.competition} />
    </>
  );
}

function CompetitionView({ competition }: { competition: Competition | undefined }) {
  const today = useToday();
  const [name, setName] = useState(competition?.name ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const left = competition && timeUntil(competition.date, today);

  return (
    <div className="stack">
      <div className="card stack">
        <label className="field">
          <span>Tävlingsdatum</span>
          <input
            className="input"
            type="date"
            value={competition?.date ?? ''}
            onChange={(e) => {
              const date = e.target.value;
              if (date) void updateCompetition((c) => ({ blocks: [], ...c, date }));
            }}
          />
        </label>
        {competition && (
          <label className="field">
            <span>Namn (valfritt)</span>
            <input
              className="input"
              value={name}
              placeholder="t.ex. DM"
              onChange={(e) => {
                setName(e.target.value);
                const next = e.target.value.trim();
                void updateCompetition((c) => c && { ...c, name: next || undefined });
              }}
            />
          </label>
        )}
        {!competition && (
          <p className="muted small" style={{ margin: 0 }}>
            Välj datum för att se hur många veckor det är kvar och planera dina block.
          </p>
        )}
      </div>

      {competition && (
        <>
          <div className="card stat-tile">
            <span className="muted small">Kvar till tävlingen</span>
            <strong>{left ? formatTimeUntil(left) : 'Tävlingen har varit'}</strong>
          </div>
          {competition.blocks.length > 0 ? (
            <BlockList competition={competition} today={today} />
          ) : (
            left && <CreateBlocks key={competition.date} available={availableWeeks(competition.date, today)} />
          )}
          <button type="button" className="btn block danger ghost" onClick={() => setConfirmRemove(true)}>
            Ta bort tävlingen
          </button>
        </>
      )}

      <Dialog
        open={confirmRemove}
        title="Ta bort tävlingen?"
        message="Datumet och blocken tas bort. Dina program och pass påverkas inte."
        actions={[
          {
            label: 'Ta bort',
            variant: 'danger',
            onClick: () => {
              setConfirmRemove(false);
              setName('');
              void removeCompetition();
            },
          },
        ]}
        onClose={() => setConfirmRemove(false)}
      />
    </div>
  );
}

/** Snabbstart: ett antal lika långa block. De går att ändra var för sig efteråt. */
function CreateBlocks({ available }: { available: number }) {
  const [weeks, setWeeks] = useState(4);
  const [count, setCount] = useState(() => Math.min(MAX_BLOCKS, Math.max(1, Math.floor(available / 4))));
  const total = weeks * count;
  const diff = available - total;

  return (
    <div className="card stack">
      <h2 className="chart-title">Planera block</h2>
      <Counter label="Antal block" value={count} max={MAX_BLOCKS} onStep={(d) => setCount((n) => n + d)} />
      <Counter label="Veckor per block" value={weeks} max={MAX_BLOCK_WEEKS} onStep={(d) => setWeeks((n) => n + d)} />
      <div role="status">
        <strong>
          {total} av {formatWeeks(available)}
        </strong>
        <div className={diff < 0 ? 'over-plan small' : 'muted small'}>
          {diff > 0 && `${formatWeeks(diff)} blir över före första blocket.`}
          {diff === 0 && 'Det går precis ihop.'}
          {diff < 0 && `${formatWeeks(-diff)} för mycket.`}
        </div>
      </div>
      <button
        type="button"
        className="btn primary block"
        onClick={() =>
          void updateCompetition(
            (c) =>
              c && {
                ...c,
                blocks: Array.from({ length: count }, (_, i) => ({ id: newId(), name: `Block ${i + 1}`, weeks })),
              },
          )
        }
      >
        Skapa block
      </button>
      <p className="muted small" style={{ margin: 0 }}>
        Veckorna räknas måndag–söndag från närmaste måndag. Tävlingsveckan är sista veckan i sista blocket.
      </p>
    </div>
  );
}

function BlockList({ competition, today }: { competition: Competition; today: string }) {
  const blocks = scheduleBlocks(competition.date, competition.blocks);
  const now = currentBlock(blocks, today);
  const total = totalWeeks(blocks);
  const spare = availableWeeks(competition.date, today) - total;
  const start = blocks[0]?.start ?? competition.date;
  const hasPassed = daysBetween(today, competition.date) < 0;

  const change = (fn: (blocks: TrainingBlock[]) => TrainingBlock[]) =>
    void updateCompetition((c) => c && { ...c, blocks: fn(c.blocks) });

  return (
    <>
      <div className="card" role="status">
        <strong>
          {blocks.length} block, {formatWeeks(total)}
        </strong>
        <div className="muted small">
          {start > today ? 'Första blocket börjar' : start === today ? 'Första blocket börjar i dag,' : 'Första blocket började'}{' '}
          {formatShortDate(start)}.{start > today && spare > 0 && ` Du har ${formatWeeks(spare)} kvar att planera innan dess.`}
        </div>
        {!hasPassed && spare < 0 && (
          <div className="over-plan small">Har du inte börjat än är planen {formatWeeks(-spare)} för lång.</div>
        )}
      </div>

      {blocks.map((b) => (
        <section key={b.id} className={`card stack ${now?.block.id === b.id ? 'accent' : ''}`}>
          <div className="row">
            <BlockName
              initial={b.name}
              onChange={(name) => change((list) => list.map((x) => (x.id === b.id ? { ...x, name } : x)))}
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={`Ta bort ${b.name}`}
              onClick={() => change((list) => list.filter((x) => x.id !== b.id))}
            >
              ✕
            </button>
          </div>
          <Counter
            label={`${formatShortDate(b.start)} – ${formatShortDate(b.end)}`}
            unit="v"
            value={b.weeks}
            max={MAX_BLOCK_WEEKS}
            onStep={(d) =>
              change((list) =>
                list.map((x) =>
                  x.id === b.id ? { ...x, weeks: Math.min(MAX_BLOCK_WEEKS, Math.max(1, x.weeks + d)) } : x,
                ),
              )
            }
          />
          {now?.block.id === b.id && (
            <div className="small">
              <span className="badge accent">Nu</span> Vecka {now.week} av {b.weeks}
            </div>
          )}
        </section>
      ))}

      {blocks.length < MAX_BLOCKS && (
        <button
          type="button"
          className="btn block"
          onClick={() =>
            change((list) => [...list, { id: newId(), name: `Block ${list.length + 1}`, weeks: list.at(-1)?.weeks ?? 4 }])
          }
        >
          + Block
        </button>
      )}
    </>
  );
}

/** Eget läge för texten, så att fältet får vara tomt medan man skriver. */
function BlockName({ initial, onChange }: { initial: string; onChange: (name: string) => void }) {
  const [text, setText] = useState(initial);
  return (
    <input
      className="input"
      aria-label="Blockets namn"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value.trim()) onChange(e.target.value.trim());
      }}
      onBlur={() => {
        if (!text.trim()) setText(initial);
      }}
    />
  );
}

interface CounterProps {
  label: string;
  unit?: string;
  value: number;
  max: number;
  onStep: (delta: -1 | 1) => void;
}

function Counter({ label, unit, value, max, onStep }: CounterProps) {
  return (
    <div className="row" role="group" aria-label={label}>
      <span className="spacer">{label}</span>
      <button type="button" className="btn small" aria-label="Minska" disabled={value <= 1} onClick={() => onStep(-1)}>
        −
      </button>
      <strong className="counter-value">
        {value}
        {unit && ` ${unit}`}
      </strong>
      <button type="button" className="btn small" aria-label="Öka" disabled={value >= max} onClick={() => onStep(1)}>
        +
      </button>
    </div>
  );
}
