// An observation is one exam's evidence about something: the whole paper, a subject or a topic.
// Every statistic is built from observations of exactly one track and one category.
import type { Category } from '../../config/categories.ts';
import type { TrackId } from '../../config/tracks.ts';
import { partTotals, sumTotals, type Totals } from '../calculations/exam.ts';
import { topicRows } from '../examReport.ts';
import type { Exam, ExamType } from '../models/exam.ts';

export interface Observation {
  examId: string;
  name: string;
  date: string;
  createdAt: number;
  totals: Totals;
  /** Marks the score is measured against. */
  outOf: number;
}

export interface Scope {
  track: TrackId;
  category: Category;
  type: ExamType | '';
  source: string;
}

/** Date limits are applied later, because comparisons need what came before them. */
export function inScope(exams: readonly Exam[], scope: Scope): Exam[] {
  return exams
    .filter((e) => e.trackId === scope.track && e.category === scope.category
      && (!scope.type || e.type === scope.type) && (!scope.source || e.source === scope.source))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt);
}

export interface DateRange { from: string; to: string }

export const inRange = <T extends { date: string }>(items: readonly T[], { from, to }: DateRange): T[] =>
  items.filter((i) => (!from || i.date >= from) && (!to || i.date <= to));

const observe = (exam: Exam, totals: Totals, outOf: number): Observation =>
  ({ examId: exam.id, name: exam.name, date: exam.date, createdAt: exam.createdAt, totals, outOf });

export const examObservations = (exams: readonly Exam[]): Observation[] => exams.map((exam) =>
  observe(exam, sumTotals(exam.subjects.map((s) => partTotals(s.mcq, s.written, exam.scoring))), exam.totalMarks));

export interface Group {
  id: string;
  name: string;
  observations: Observation[];
}

export interface TopicGroup extends Group {
  subjectId: string;
  subjectName: string;
}

/** One group per subject, named as in its most recent exam. `exams` must be oldest first. */
export function subjectGroups(exams: readonly Exam[]): Group[] {
  const groups = new Map<string, Group>();
  for (const exam of exams) {
    for (const result of exam.subjects) {
      const group: Group = groups.get(result.subjectId) ?? { id: result.subjectId, name: '', observations: [] };
      group.name = result.subjectName;
      const totals = partTotals(result.mcq, result.written, exam.scoring);
      group.observations.push(observe(exam, totals, totals.marks));
      groups.set(group.id, group);
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Only what can honestly be attributed to a topic: a breakdown, or a subject's single topic. */
export function topicGroups(exams: readonly Exam[], topicName: (id: string) => string): TopicGroup[] {
  const groups = new Map<string, TopicGroup>();
  for (const exam of exams) {
    for (const result of exam.subjects) {
      for (const row of topicRows(result, exam.scoring, topicName)) {
        if (!row.topicId || !row.totals) continue;
        const group: TopicGroup = groups.get(row.topicId)
          ?? { id: row.topicId, name: '', subjectId: result.subjectId, subjectName: '', observations: [] };
        group.name = row.label;
        group.subjectName = result.subjectName;
        group.observations.push(observe(exam, row.totals, row.totals.marks));
        groups.set(group.id, group);
      }
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}
