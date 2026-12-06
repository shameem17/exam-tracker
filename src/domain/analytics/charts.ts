// Everything the charts and the heatmap plot, prepared and tested here. Charts only draw it.
import { ANALYTICS } from '../../config/analytics.ts';
import type { Category } from '../../config/categories.ts';
import { CATEGORY_IDS } from '../../config/categories.ts';
import { accuracy, scorePercentage, type Totals } from '../calculations/exam.ts';
import type { DateRange, Observation, Scope, TopicGroup } from './observations.ts';
import { examObservations, inRange, inScope } from './observations.ts';
import { ranking, scoreOf, summarize, type Stat } from './summary.ts';
import type { Exam } from '../models/exam.ts';

export interface PerformancePoint {
  /** Position on the axis, so two exams on one day stay apart. */
  index: number;
  id: string;
  name: string;
  date: string;
  score: number | null;
  accuracy: number | null;
}

export const performanceSeries = (list: readonly Observation[]): PerformancePoint[] =>
  list.map((o, index) => ({
    index, id: o.examId, name: o.name, date: o.date,
    score: scoreOf(o), accuracy: accuracy(o.totals.correct, o.totals.wrong),
  }));

export interface SubjectBar { id: string; name: string; exams: number; accuracy: number | null; score: number | null }

export const subjectBars = (stats: readonly Stat[]): SubjectBar[] =>
  stats.map(({ group, summary }) => ({
    id: group.id, name: group.name, exams: summary.count, accuracy: summary.accuracy, score: summary.aggregateScore,
  }));

export interface CountBar { name: string; correct: number; wrong: number; skipped: number }

/** Subjects with no question counts (written papers) have nothing to stack. */
export const stackedCounts = (stats: readonly Stat[]): CountBar[] =>
  stats.filter((s) => s.summary.totals.questions > 0).map(({ group, summary }) => ({
    name: group.name, correct: summary.totals.correct, wrong: summary.totals.wrong, skipped: summary.totals.skipped,
  }));

export interface Slice { key: 'correct' | 'wrong' | 'skipped'; label: string; value: number; share: number }

/** Null when there are no questions to distribute. Zero slices are left out. */
export function answerDistribution(totals: Totals): Slice[] | null {
  if (totals.questions <= 0) return null;
  const all: Slice[] = [
    { key: 'correct', label: 'Correct', value: totals.correct, share: (totals.correct * 100) / totals.questions },
    { key: 'wrong', label: 'Wrong', value: totals.wrong, share: (totals.wrong * 100) / totals.questions },
    { key: 'skipped', label: 'Skipped', value: totals.skipped, share: (totals.skipped * 100) / totals.questions },
  ];
  return all.filter((s) => s.value > 0);
}

export interface TopicBar { id: string; name: string; subject: string; attempts: number; value: number }

/** Topics with enough evidence only, best first. */
export function topicBars(stats: readonly Stat<TopicGroup>[]) {
  const { basis, qualified } = ranking(stats, ANALYTICS.topicRanking);
  const items = qualified.map(({ group, summary }): TopicBar => ({
    id: group.id, name: group.name, subject: group.subjectName, attempts: summary.count,
    value: (basis === 'accuracy' ? summary.accuracy : summary.aggregateScore)!,
  }));
  return { basis, items };
}

export interface CategoryBar {
  category: Category;
  exams: number;
  averageScore: number | null;
  accuracy: number | null;
}

/** Each category is summarised on its own, then placed side by side. Nothing is added across them. */
export function categoryComparison(exams: readonly Exam[], scope: Omit<Scope, 'category'>, range: DateRange): CategoryBar[] {
  return CATEGORY_IDS.map((category) => {
    const summary = summarize(inRange(examObservations(inScope(exams, { ...scope, category })), range));
    return { category, exams: summary.count, averageScore: summary.averageScore, accuracy: summary.accuracy };
  });
}

export interface MonthPoint {
  /** YYYY-MM */
  month: string;
  exams: number;
  /** Null in months without exams, so the gap shows. */
  score: number | null;
  accuracy: number | null;
}

const monthAfter = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
};

/** Each month is its own aggregate: all marks won over all marks available, and correct over attempted. */
export function monthlyTrend(list: readonly Observation[]): MonthPoint[] {
  if (list.length === 0) return [];
  const byMonth = new Map<string, Observation[]>();
  for (const o of list) byMonth.set(o.date.slice(0, 7), [...(byMonth.get(o.date.slice(0, 7)) ?? []), o]);
  const months = [...byMonth.keys()].sort();
  const out: MonthPoint[] = [];
  for (let m = months[0]!; m <= months[months.length - 1]!; m = monthAfter(m)) {
    const group = byMonth.get(m);
    if (!group) { out.push({ month: m, exams: 0, score: null, accuracy: null }); continue; }
    const s = summarize(group);
    out.push({ month: m, exams: group.length, score: s.aggregateScore, accuracy: s.accuracy });
  }
  return out;
}

// ---------- Heatmap ----------

export type HeatMetric = 'activity' | 'performance' | 'accuracy';

export interface DayAggregate {
  date: string;
  exams: { id: string; name: string }[];
  /** All marks won ÷ all marks available across that day's exams. */
  score: number | null;
  /** All correct ÷ all attempted across that day's exams. */
  accuracy: number | null;
}

export function dailyAggregates(list: readonly Observation[]): Map<string, DayAggregate> {
  const byDay = new Map<string, Observation[]>();
  for (const o of list) byDay.set(o.date, [...(byDay.get(o.date) ?? []), o]);
  return new Map([...byDay].map(([date, group]) => {
    const s = summarize(group);
    return [date, {
      date, exams: group.map((o) => ({ id: o.examId, name: o.name })),
      score: scorePercentage(s.totals.obtained, group.reduce((n, o) => n + o.outOf, 0)),
      accuracy: s.accuracy,
    }];
  }));
}

/** The number a day's cell shows, or null when the day has no data for this metric. */
export function cellValue(day: DayAggregate | undefined, metric: HeatMetric): number | null {
  if (!day) return null;
  return metric === 'activity' ? day.exams.length : metric === 'performance' ? day.score : day.accuracy;
}

const DAY = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export interface Calendar {
  start: string;
  end: string;
  /** True when the chosen dates were longer than the heatmap can show. */
  capped: boolean;
  /** Columns of seven days from the week start. Days outside the range are null. */
  weeks: (string | null)[][];
}

export function calendar(range: DateRange, today: string, weekStart: number = ANALYTICS.heatmap.weekStart): Calendar {
  const { defaultWeeks, maxDays } = ANALYTICS.heatmap;
  const end = range.to && (!range.from || range.from <= range.to) ? range.to : today;
  let start = range.from && range.from <= end ? range.from : iso(time(end) - (defaultWeeks * 7 - 1) * DAY);
  const capped = (time(end) - time(start)) / DAY + 1 > maxDays;
  if (capped) start = iso(time(end) - (maxDays - 1) * DAY);

  const lead = (new Date(time(start)).getUTCDay() - weekStart + 7) % 7;
  const days: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let t = time(start); t <= time(end); t += DAY) days.push(iso(t));
  while (days.length % 7 !== 0) days.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  return { start, end, capped, weeks };
}
