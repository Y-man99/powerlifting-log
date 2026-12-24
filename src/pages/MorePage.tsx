import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';

const LINKS = [
  { to: '/ovningar', title: 'Övningar', sub: 'Historik per övning, skapa och redigera' },
  { to: '/tavling', title: 'Tävling', sub: 'Veckor kvar och planering av block' },
  { to: '/data', title: 'Export och import', sub: 'Säkerhetskopiera och flytta din data' },
  { to: '/installningar', title: 'Inställningar', sub: 'RPE/RIR, viktsteg, lagring' },
];

export function MorePage() {
  return (
    <>
      <PageHeader title="Mer" large />
      <div className="list">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} className="list-item">
            <div className="list-item-main">
              <span className="list-item-title">{l.title}</span>
              <span className="list-item-sub">{l.sub}</span>
            </div>
            <span className="chevron">›</span>
          </Link>
        ))}
      </div>
      <p className="muted small" style={{ margin: '24px 4px' }}>
        Powerlifting-logg {__APP_VERSION__}. All data sparas bara på den här enheten – exportera regelbundet som
        säkerhetskopia.
      </p>
    </>
  );
}
