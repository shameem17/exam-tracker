// Goal progress. Computed from recorded exams every time; nothing about progress is stored.
import { ANALYTICS } from '../config/analytics.ts';
import { examObservations, inRange, inScope, subjectGroups, topicGroups, type DateRange } from './analytics/observations.ts';
import { summarize } from './analytics/summary.ts';
import type { Goal, GoalKind } from './models/goal.ts';
import type { Exam } from './models/exam.ts';

const DAY = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * The calendar week (starting on the configured weekday) or month that contains `today`,
 * or the one `back` periods earlier. Both ends are included.
 */
export function periodRange(period: 'week' | 'month', today: string, back = 0): DateRange {
  if (period === 'week') {
    const day = new Date(toTime(today)).getUTCDay();
    const start = toTime(today) - ((day - ANALYTICS.heatmap.weekStart + 7) % 7) * DAY - back * 7 * DAY;
    return { from: toDate(start), to: toDate(start + 6 * DAY) };
  }
  const [year, month] = today.split('-').map(Number) as [number, number];
  const first = Date.UTC(year, month - 1 - back, 1);
  const last = Date.UTC(year, month - back, 0);
  return { from: toDate(first), to: toDate(last) };
}

export type GoalStatus = 'met' | 'in-progress' | 'missed' | 'no-data';

export interface PeriodResult {
  range: DateRange;
  /** Exams counted, or the percentage reached; null when there is nothing to measure. */
  value: number | null;
  exams: number;
  status: GoalStatus;
}

const reached = (kind: GoalKind, value: number | null, exams: number, target: number) =>
  kind === 'exams' ? exams >= target : value !== null && value >= target;

/** One period of one goal. A period still running is "in progress"; a finished one is "missed". */
export function goalPeriod(goal: Goal, exams: readonly Exam[], range: DateRange, today: string): PeriodResult {
  const scoped = inScope(exams, { track: goal.trackId, category: goal.category, type: '', source: '' });
  const name = () => '';
  let observations;
  if (goal.scope === 'overall') observations = examObservations(scoped);
  else if (goal.scope === 'subject') observations = subjectGroups(scoped).find((g) => g.id === goal.subjectId)?.observations ?? [];
  else observations = topicGroups(scoped, name).find((g) => g.id === goal.topicId)?.observations ?? [];

  const summary = summarize(inRange(observations, range));
  const value = goal.kind === 'exams' ? summary.count
    : goal.kind === 'accuracy' ? summary.accuracy : summary.aggregateScore;
  const status: GoalStatus = reached(goal.kind, value, summary.count, goal.target) ? 'met'
    : range.to >= today ? (summary.count === 0 ? 'no-data' : 'in-progress')
      : summary.count === 0 ? 'no-data' : 'missed';
  return { range, value, exams: summary.count, status };
}

export interface GoalProgress {
  current: PeriodResult;
  /** Most recent finished periods first. */
  history: PeriodResult[];
}

export const HISTORY_PERIODS = 4;

export function goalProgress(goal: Goal, exams: readonly Exam[], today: string): GoalProgress {
  return {
    current: goalPeriod(goal, exams, periodRange(goal.period, today), today),
    history: Array.from({ length: HISTORY_PERIODS }, (_, i) =>
      goalPeriod(goal, exams, periodRange(goal.period, today, i + 1), today)),
  };
}

