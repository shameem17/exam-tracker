export const BACKUP = {
  /** Remind you when changes are older than this and still not in a backup. */
  reminderDays: 14,
  /** Larger files are refused before they are read. */
  maxFileBytes: 10 * 1024 * 1024,
  maxRecords: 20_000,
  /** Exam ids remembered with the backup date. Beyond this the status falls back to edit times only. */
  maxTrackedExams: 5000,
  /** Firestore allows 500 writes per batch; stay below it. */
  batchSize: 400,
} as const;
