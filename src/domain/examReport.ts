// Everything a single exam report shows, derived from the stored inputs.
import { partTotals, type Totals } from './calculations/exam.ts';
import { toRow } from './examHistory.ts';
import { EPSILON, type Exam, type SubjectResult } from './models/exam.ts';

export interface TopicRow {
  /** Absent on the "Unspecified" remainder. */
  topicId?: string;
  label: string;
  /** Null when the topic was tagged but no figures can be attributed to it. */
  totals: Totals | null;
  note?: string;
}

/**
 * One tagged topic without a breakdown takes the subject result. Several without a
 * breakdown get no figures. Whatever a breakdown leaves over is shown as unspecified.
 */
export function topicRows(
  subject: SubjectResult, scoring: Exam['scoring'], topicName: (id: string) => string,
): TopicRow[] {
  if (subject.topicIds.length === 0) return [];
  const whole = partTotals(subject.mcq, subject.written, scoring);
  if (subject.topics.length === 0) {
    return subject.topicIds.length === 1
      ? [{ topicId: subject.topicIds[0]!, label: topicName(subject.topicIds[0]!), totals: whole, note: 'Only topic of this subject' }]
      : subject.topicIds.map((id) => ({ topicId: id, label: topicName(id), totals: null, note: 'No breakdown entered' }));
  }

  const rows: TopicRow[] = subject.topics.map((t) => ({
    topicId: t.topicId, label: t.topicName, totals: partTotals(t.mcq, t.written, scoring),
  }));
  const rest = { ...whole };
  for (const { totals } of rows) {
    for (const key of Object.keys(rest) as (keyof Totals)[]) rest[key] -= totals![key];
  }
  for (const id of subject.topicIds) {
    if (!subject.topics.some((t) => t.topicId === id)) {
      rows.push({ topicId: id, label: topicName(id), totals: null, note: 'No breakdown entered' });
    }
  }
  if (rest.questions > 0 || rest.marks > EPSILON) rows.push({ label: 'Unspecified', totals: rest });
  return rows;
}

/** Null wherever the record does not hold enough to say. */
export function timeAnalysis(exam: Exam) {
  const { totals } = toRow(exam);
  const taken = exam.timeTakenMin ?? null;
  const per = (count: number) => (taken !== null && count > 0 ? (taken * 60) / count : null);
  return {
    allowed: exam.durationMin ?? null,
    taken,
    /** Negative when you went over. */
    left: taken !== null && exam.durationMin !== undefined ? exam.durationMin - taken : null,
    secondsPerQuestion: per(exam.totalQuestions ?? totals.questions),
    secondsPerAttempt: per(totals.correct + totals.wrong),
  };
}

export function examMetrics(exam: Exam) {
  const { totals } = toRow(exam);
  const attempted = totals.correct + totals.wrong;
  const unassignedMarks = exam.totalMarks - totals.marks;
  const unassignedQuestions = (exam.totalQuestions ?? totals.questions) - totals.questions;
  return {
    attempted,
    attemptRate: totals.questions > 0 ? (attempted / totals.questions) * 100 : null,
    marksFromCorrect: exam.scoring ? totals.correct * exam.scoring.marksPerQuestion : null,
    unassignedMarks: unassignedMarks > EPSILON ? unassignedMarks : 0,
    unassignedQuestions: Math.max(0, unassignedQuestions),
  };
}
