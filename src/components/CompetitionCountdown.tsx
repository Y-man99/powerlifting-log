import { Link } from 'react-router';
import { currentBlock, formatTimeUntil, scheduleBlocks, timeUntil } from '../domain/competition';
import { useSettings } from '../hooks/useSettings';
import { useToday } from '../hooks/useToday';

/** Nedräkning på Träna. Visas bara när det finns en kommande tävling. */
export function CompetitionCountdown() {
  const { competition } = useSettings();
  const today = useToday();
  const left = competition && timeUntil(competition.date, today);
  if (!competition || !left) return null;
  const now = currentBlock(scheduleBlocks(competition.date, competition.blocks), today);

  return (
    <Link to="/tavling" className="list" style={{ textDecoration: 'none' }}>
      <div className="list-item">
        <div className="list-item-main">
          <span className="list-item-title">
            {competition.name || 'Tävling'}: {formatTimeUntil(left)}
          </span>
          {now && (
            <span className="list-item-sub">
              {now.block.name} · vecka {now.week} av {now.block.weeks}
            </span>
          )}
        </div>
        <span className="chevron">›</span>
      </div>
    </Link>
  );
}
