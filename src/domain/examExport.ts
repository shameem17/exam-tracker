import type { Exam } from './models/exam.ts';

/** Same record shape as the database, plus the id, so a later import can validate it. */
export function examExport(exams: readonly Exam[], now: Date) {
  return {
    app: 'exam-tracker' as const,
    kind: 'exams' as const,
    schemaVersion: 1 as const,
    exportedAt: now.toISOString(),
    exams: [...exams].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt),
  };
}

/** Keeps letters of any language, including their vowel signs. */
export function safeFileName(text: string): string {
  const clean = text.replace(/[^\p{L}\p{M}\p{N}._ -]+/gu, ' ').trim().replace(/\s+/g, '-');
  return clean.slice(0, 60).replace(/^[.-]+|[.-]+$/g, '') || 'exam';
}
