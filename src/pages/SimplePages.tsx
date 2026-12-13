import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';

export function ProgramPlaceholderPage() {
  return (
    <>
      <PageHeader title="Program" large />
      <div className="card empty">
        Träningsprogram kommer i fas 2: bygg en standardvecka, duplicera den till ett block och starta dagens pass med
        ett tryck.
      </div>
    </>
  );
}

export function AnalysisPlaceholderPage() {
  return (
    <>
      <PageHeader title="Analys" large />
      <div className="card empty">
        Analys kommer i fas 3: e1RM, grafer över tid, personliga rekord, skivkalkylator och CSV-export.
      </div>
    </>
  );
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Hittades inte" backTo="/" />
      <div className="card empty">
        Sidan finns inte. <Link to="/">Till startsidan</Link>
      </div>
    </>
  );
}
