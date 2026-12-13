import { useEffect, useState } from 'react';

/** Aktuell tid som uppdateras med jämna mellanrum (för t.ex. passets längd). */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
