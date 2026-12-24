import { appSettingsSchema } from '../../domain/schemas';
import type { AppSettings, Competition } from '../../domain/types';
import { db } from '../db';

const KEY = 'app';

export const DEFAULT_SETTINGS: AppSettings = appSettingsSchema.parse({});

/** Läser inställningarna. Saknade eller trasiga värden ersätts med standardvärden. */
export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get(KEY);
  const parsed = appSettingsSchema.safeParse(row?.value ?? {});
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const current = await getSettings();
    await db.settings.put({ key: KEY, value: appSettingsSchema.parse({ ...current, ...patch }) });
  });
}

/**
 * Ändrar tävlingen utifrån det som ligger i databasen just nu, så att snabba
 * tryck i följd aldrig tappas. Returnerar `change` undefined ändras inget.
 */
export async function updateCompetition(
  change: (current: Competition | undefined) => Competition | undefined,
): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const competition = change((await getSettings()).competition);
    if (competition) await updateSettings({ competition });
  });
}

export async function removeCompetition(): Promise<void> {
  await updateSettings({ competition: undefined });
}
