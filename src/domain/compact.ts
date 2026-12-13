/**
 * Tar bort egenskaper vars värde är undefined.
 *
 * Valfria fält ska utelämnas helt i databasen. Annars skulle ett objekt se
 * olika ut före och efter en export/import (JSON tappar undefined-fält).
 */
export function compact<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) out[key] = value;
  }
  return out as T;
}
