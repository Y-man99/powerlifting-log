import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/**
 * Går tillbaka ett steg i historiken. Om sidan öppnades direkt (t.ex. efter
 * omladdning) finns ingen historik – då går vi till `fallback` i stället.
 */
export function useBack(fallback: string) {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback(() => {
    if (location.key !== 'default') void navigate(-1);
    else void navigate(fallback, { replace: true });
  }, [navigate, location.key, fallback]);
}
