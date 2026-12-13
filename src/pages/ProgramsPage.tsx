/** Fliken Program: aktivt program överst, sedan övriga program. */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Sheet } from '../components/Overlays';
import { PageHeader } from '../components/PageHeader';
import { createProgram, listPrograms } from '../db/repositories/programs';
import { dateForDay, formatShortDate } from '../domain/schedule';

export function ProgramsPage() {
  const navigate = useNavigate();
  const programs = useLiveQuery(listPrograms);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const create = async () => {
    const id = await createProgram(name);
    setCreating(false);
    setName('');
    void navigate(`/program/${id}`);
  };

  return (
    <>
      <PageHeader
        title="Program"
        large
        right={
          <button type="button" className="btn small primary" onClick={() => setCreating(true)}>
            + Nytt
          </button>
        }
      />

      {programs?.length === 0 && (
        <div className="card empty">
          Inga program än. Skapa ett program, bygg en standardvecka och duplicera den till ett block.
        </div>
      )}

      {programs && programs.length > 0 && (
        <div className="list">
          {programs.map((p) => (
            <Link key={p.id} to={`/program/${p.id}`} className="list-item">
              <div className="list-item-main">
                <span className="list-item-title">
                  {p.name} {p.isActive && <span className="badge accent">Aktivt</span>}
                </span>
                {p.startDate && <span className="list-item-sub">Start {formatShortDate(dateForDay(p.startDate, 1))}</span>}
              </div>
              <span className="chevron">›</span>
            </Link>
          ))}
        </div>
      )}

      <Sheet open={creating} title="Nytt program" onClose={() => setCreating(false)}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <label className="field">
            <span>Namn</span>
            <input
              className="input"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="t.ex. Block 1 – volym"
              enterKeyHint="done"
            />
          </label>
          <p className="small muted">Programmet får en tom vecka (dag 1–7). Fyll i dagarna och duplicera sedan veckan.</p>
          <button type="submit" className="btn primary big block">
            Skapa program
          </button>
        </form>
      </Sheet>
    </>
  );
}
