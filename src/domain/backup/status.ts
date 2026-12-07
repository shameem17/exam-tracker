import { z } from 'zod';
import { BACKUP } from '../../config/backup.ts';

/** The one small record that remembers when a backup file was last made. */
export const backupMetaSchema = z.strictObject({
  lastBackupAt: z.number().finite().positive(),
  lastBackupExamCount: z.number().int().min(0),
  /** Which exams that file held, so exams restored later with old edit times are still noticed. */
  lastBackupExamIds: z.array(z.string().min(1).max(100)).max(BACKUP.maxTrackedExams).optional(),
});
export type BackupMeta = z.infer<typeof backupMetaSchema>;

export type BackupState = 'empty' | 'never' | 'changed' | 'current';

export interface BackupStatus {
  state: BackupState;
  /** Exams that are not in the last backup, or were edited after it was made. */
  changedExams: number;
  daysSince: number | null;
  /** True when the reminder should be shown. */
  due: boolean;
}

const DAY = 86_400_000;

/**
 * "Last backup" means the moment a backup file was created on this device. The app cannot see
 * whether you kept that file, so it only reports what it did.
 */
export function backupStatus(
  meta: BackupMeta | null, exams: readonly { id: string; updatedAt: number }[], now: number,
): BackupStatus {
  if (exams.length === 0) return { state: 'empty', changedExams: 0, daysSince: null, due: false };
  if (!meta) return { state: 'never', changedExams: exams.length, daysSince: null, due: true };
  const held = meta.lastBackupExamIds ? new Set(meta.lastBackupExamIds) : null;
  const changedExams = exams.filter((e) => e.updatedAt > meta.lastBackupAt || (held !== null && !held.has(e.id))).length;
  const daysSince = Math.floor((now - meta.lastBackupAt) / DAY);
  return {
    state: changedExams > 0 ? 'changed' : 'current', changedExams, daysSince,
    due: changedExams > 0 && daysSince >= BACKUP.reminderDays,
  };
}
