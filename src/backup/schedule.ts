import type { IsoDate } from '../types/lead';

export type BackupMode = 'folder' | 'download';

export interface BackupSettings {
  /** Null while automatic backups are off */
  mode: BackupMode | null;
  folderName: string;
  /** The day and the exact time (in ms) of the last backup that worked */
  lastDay: IsoDate | null;
  lastAt: number | null;
}

export const NO_BACKUP: BackupSettings = { mode: null, folderName: '', lastDay: null, lastAt: null };

/** How often today's file in the folder is brought up to date. */
export const REFRESH_MS = 10 * 60_000;

/** The first time the CRM is open on a day, always. After that, a folder's file for the day follows the
    changes. Downloads stay at one a day, or the Downloads folder would fill up. */
export function backupDue(
  { mode, lastDay, lastAt }: BackupSettings,
  today: IsoDate,
  now: number,
  changed: boolean,
): boolean {
  if (!mode) return false;
  if (lastDay !== today) return true;
  return mode === 'folder' && changed && now - (lastAt ?? 0) >= REFRESH_MS;
}

export const backupName = (today: IsoDate) => `vyuooha-backup-${today}.xlsx`;
