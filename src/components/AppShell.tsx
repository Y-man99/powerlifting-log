/**
 * Ramen runt alla sidor: innehåll + flikmeny längst ned (på flikarnas
 * startsidor) + en genväg tillbaka till ett pågående pass.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { getActiveWorkout } from '../db/repositories/workouts';
import { formatDuration } from '../domain/format';
import { useNow } from '../hooks/useNow';
import { BarbellIcon, CalendarIcon, ChartIcon, HistoryIcon, MoreIcon } from './Icons';

const TABS = [
  { to: '/', label: 'Träna', icon: <BarbellIcon /> },
  { to: '/historik', label: 'Historik', icon: <HistoryIcon /> },
  { to: '/program', label: 'Program', icon: <CalendarIcon /> },
  { to: '/analys', label: 'Analys', icon: <ChartIcon /> },
  { to: '/mer', label: 'Mer', icon: <MoreIcon /> },
];

export function AppShell() {
  const { pathname } = useLocation();
  const showTabs = TABS.some((t) => t.to === pathname);

  return (
    <div className={`app ${showTabs ? 'with-tabs' : ''}`}>
      <main className="page">
        <Outlet />
      </main>
      {showTabs && (
        <>
          {pathname !== '/' && <ActiveWorkoutBanner />}
          <nav className="tabbar" aria-label="Huvudmeny">
            {TABS.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.to === '/'}>
                {t.icon}
                {t.label}
              </NavLink>
            ))}
          </nav>
        </>
      )}
      <ScrollRestoration />
    </div>
  );
}

function ActiveWorkoutBanner() {
  const active = useLiveQuery(getActiveWorkout);
  const now = useNow();
  if (!active) return null;
  return (
    <Link to={`/pass/${active.id}`} className="active-banner">
      <span>Pågående pass · {formatDuration(now - active.startedAt)}</span>
      <span className="spacer" />
      <span>Fortsätt ›</span>
    </Link>
  );
}
