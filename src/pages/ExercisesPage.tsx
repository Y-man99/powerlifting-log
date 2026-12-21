import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { listExercises } from '../db/repositories/exercises';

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
      <div className="list">
        {exercises?.map((e) => (
          <Link key={e.id} to={`/ovningar/${e.id}`} className="list-item">
            <div className="list-item-main">
              <span className="list-item-title">{e.name}</span>
              {e.unilateral && <span className="list-item-sub">Unilateral</span>}
              {e.note && <span className="list-item-sub">{e.note}</span>}
            </div>
            <span className="chevron">›</span>
          </Link>
        ))}
      </div>
    </>
  );
}
