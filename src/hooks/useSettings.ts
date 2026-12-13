import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS, getSettings } from '../db/repositories/settings';
import type { AppSettings } from '../domain/types';

export function useSettings(): AppSettings {
  return useLiveQuery(getSettings) ?? DEFAULT_SETTINGS;
}
