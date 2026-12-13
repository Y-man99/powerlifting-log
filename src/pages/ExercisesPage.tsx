import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { listExercises } from '../db/repositories/exercises';
import { groupByCategory } from '../domain/exercises';

export function ExercisesPage() {
  const exercises = useLiveQuery(listExercises);

  return (
    <>
      <PageHeader
        title="Övningar"
        backTo="/mer"
        backLabel="Mer"
        right={
          <Link to="/ovningar/ny" className="btn small primary">
            + Ny
          </Link>
        }
      />
      {groupByCategory(exercises ?? []).map((group) => (
        <div key={group.category}>
          <div className="section-title">{group.label}</div>
          <div className="list">
            {group.items.map((e) => (
              <Link key={e.id} to={`/ovningar/${e.id}`} className="list-item">
                <div className="list-item-main">
                  <span className="list-item-title">{e.name}</span>
                  {e.note && <span className="list-item-sub">{e.note}</span>}
                </div>
                <span className="chevron">›</span>
              </Link>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
