import { toIsoDate } from '../domain/format';
import { useNow } from './useNow';

/** Dagens datum som 'YYYY-MM-DD' (uppdateras om appen står öppen över midnatt). */
export function useToday(): string {
  return toIsoDate(useNow(60_000));
}
