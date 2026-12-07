// Spreadsheet export. Values are exactly what the app computes; rounding is left to you.
import { accuracy, partTotals, scorePercentage, sumTotals } from '../calculations/exam.ts';
import type { Exam } from '../models/exam.ts';

export type Cell = string | number | boolean | null | undefined;

/** Stops a spreadsheet from running text such as "=1+1" or "@SUM" as a formula. */
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: Cell): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(Number(value.toFixed(6))) : '';
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
  const text = FORMULA_START.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly (readonly Cell[])[]): string {
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

const byDate = (a: Exam, b: Exam) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
const iso = (time: number) => new Date(time).toISOString();

export function examsCsv(exams: readonly Exam[]): string {
  const rows = [...exams].sort(byDate).map((e) => {
    const t = sumTotals(e.subjects.map((s) => partTotals(s.mcq, s.written, e.scoring)));
    return [
      e.id, e.trackId, e.category, e.type, e.name, e.date, e.source, e.result, e.rank,
      e.totalMarks, e.totalQuestions, e.durationMin, e.timeTakenMin,
      e.scoring?.marksPerQuestion, e.scoring?.negativePerWrong,
      e.subjects.map((s) => s.subjectName).join(' | '),
      t.questions, t.correct, t.wrong, t.skipped, t.negative, t.obtained,
      accuracy(t.correct, t.wrong), scorePercentage(t.obtained, e.totalMarks),
      e.remark, iso(e.createdAt), iso(e.updatedAt),
    ];
  });
  return toCsv([
    'id', 'track', 'category', 'exam_type', 'name', 'date', 'source', 'result', 'rank',
    'total_marks', 'total_questions', 'duration_min', 'time_taken_min',
    'marks_per_question', 'negative_per_wrong', 'subjects',
    'questions', 'correct', 'wrong', 'skipped', 'negative_marks', 'obtained_marks',
    'accuracy_pct', 'score_pct', 'remark', 'created_at', 'updated_at',
  ], rows);
}

/** One row per subject per exam. */
export function subjectResultsCsv(exams: readonly Exam[]): string {
  const rows = [...exams].sort(byDate).flatMap((e) => e.subjects.map((s) => {
    const t = partTotals(s.mcq, s.written, e.scoring);
    return [
      e.id, e.trackId, e.category, e.name, e.date, s.subjectId, s.subjectName,
      t.questions, t.correct, t.wrong, t.skipped, t.negative, t.obtained, t.marks,
      accuracy(t.correct, t.wrong), scorePercentage(t.obtained, t.marks),
      s.timeTakenMin, s.topicIds.length, s.remark,
    ];
  }));
  return toCsv([
    'exam_id', 'track', 'category', 'exam_name', 'date', 'subject_id', 'subject',
    'questions', 'correct', 'wrong', 'skipped', 'negative_marks', 'obtained_marks', 'marks_covered',
    'accuracy_pct', 'score_pct', 'time_taken_min', 'topics_tagged', 'remark',
  ], rows);
}

/** One row per topic breakdown that was actually entered. Nothing is estimated. */
export function topicResultsCsv(exams: readonly Exam[]): string {
  const rows = [...exams].sort(byDate).flatMap((e) => e.subjects.flatMap((s) => s.topics.map((topic) => {
    const t = partTotals(topic.mcq, topic.written, e.scoring);
    return [
      e.id, e.trackId, e.category, e.name, e.date, s.subjectName, topic.topicId, topic.topicName,
      t.questions, t.correct, t.wrong, t.skipped, t.negative, t.obtained,
      accuracy(t.correct, t.wrong),
    ];
  })));
  return toCsv([
    'exam_id', 'track', 'category', 'exam_name', 'date', 'subject', 'topic_id', 'topic',
    'questions', 'correct', 'wrong', 'skipped', 'negative_marks', 'obtained_marks', 'accuracy_pct',
  ], rows);
}
