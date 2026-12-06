import { ANALYTICS } from '../../config/analytics.ts';
import { accuracy, scorePercentage, sumTotals } from '../calculations/exam.ts';
import type { Group, Observation, DateRange } from './observations.ts';
import { inRange } from './observations.ts';

export const scoreOf = (o: Observation) => scorePercentage(o.totals.obtained, o.outOf);
const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const rate = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : null);

export function summarize(list: readonly Observation[]) {
  const totals = sumTotals(list.map((o) => o.totals));
  const outOf = list.reduce((sum, o) => sum + o.outOf, 0);
  const scored = list.flatMap((o) => {
    const score = scoreOf(o);
    return score === null ? [] : [{ observation: o, score }];
  });
  const ranked = [...scored].sort((a, b) => b.score - a.score || b.observation.date.localeCompare(a.observation.date));
  return {
    count: list.length,
    firstDate: list.reduce((min, o) => (!min || o.date < min ? o.date : min), ''),
    lastDate: list.reduce((max, o) => (o.date > max ? o.date : max), ''),
    totals,
    attempted: totals.correct + totals.wrong,
    /** Mean of each exam's score %: every exam counts equally. */
    averageScore: mean(scored.map((s) => s.score)),
    /** All marks won out of all marks available: larger papers count more. */
    aggregateScore: scorePercentage(totals.obtained, outOf),
    averageObtained: mean(list.map((o) => o.totals.obtained)),
    averageOutOf: mean(list.map((o) => o.outOf)),
    /** True when exams have different totals, so average marks should be read with care. */
    unequalTotals: new Set(list.map((o) => o.outOf)).size > 1,
    accuracy: accuracy(totals.correct, totals.wrong),
    wrongRate: rate(totals.wrong, totals.questions),
    skipRate: rate(totals.skipped, totals.questions),
    best: ranked[0] ?? null,
    /** Only meaningful with something to compare against. */
    worst: ranked.length > 1 ? ranked[ranked.length - 1]! : null,
  };
}

export type Summary = ReturnType<typeof summarize>;

const DAY = 86_400_000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The `days` days ending on `today`, both included. */
export const lastDays = (today: string, days: number): DateRange =>
  ({ from: toDate(toTime(today) - (days - 1) * DAY), to: today });

/** The period of equal length that ends the day before `from`. */
export function previousRange({ from, to }: DateRange): DateRange {
  const length = Math.round((toTime(to) - toTime(from)) / DAY) + 1;
  return { from: toDate(toTime(from) - length * DAY), to: toDate(toTime(from) - DAY) };
}

export type Change =
  | { status: 'insufficient'; current: number; previous: number; basis: string }
  | {
    status: 'ok';
    direction: 'improving' | 'declining' | 'steady';
    basis: string;
    current: Summary;
    previous: Summary;
    scoreDelta: number | null;
    accuracyDelta: number | null;
  };

/**
 * With both dates set: that period against the equal period before it.
 * Otherwise: the last exams against the ones before them. `list` is oldest first.
 */
export function compare(list: readonly Observation[], range: DateRange): Change {
  const { window, minExams, points } = ANALYTICS.change;
  let current: Observation[];
  let previous: Observation[];
  let basis: string;
  if (range.from && range.to && range.from <= range.to) {
    const before = previousRange(range);
    current = inRange(list, range);
    previous = inRange(list, before);
    basis = `${range.from} to ${range.to} against ${before.from} to ${before.to}`;
  } else {
    const filtered = inRange(list, range);
    current = filtered.slice(-window);
    previous = filtered.slice(0, -window).slice(-window);
    basis = `last ${current.length} against the ${previous.length} before`;
  }
  if (current.length < minExams || previous.length < minExams) {
    return { status: 'insufficient', current: current.length, previous: previous.length, basis };
  }
  const now = summarize(current);
  const then = summarize(previous);
  const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  const scoreDelta = delta(now.aggregateScore, then.aggregateScore);
  const moved = scoreDelta ?? 0;
  return {
    status: 'ok', basis, current: now, previous: then, scoreDelta,
    accuracyDelta: delta(now.accuracy, then.accuracy),
    // A hair of tolerance, so exactly the threshold is not lost to floating point.
    direction: moved >= points - 1e-9 ? 'improving' : moved <= -points + 1e-9 ? 'declining' : 'steady',
  };
}

export interface Stat<G extends Group = Group> {
  group: G;
  summary: Summary;
  change: Change;
}

/** Statistics per subject or topic. Groups with nothing inside the dates are left out. */
export function groupStats<G extends Group>(groups: readonly G[], range: DateRange): Stat<G>[] {
  return groups.flatMap((group) => {
    const list = inRange(group.observations, range);
    return list.length ? [{ group, summary: summarize(list), change: compare(group.observations, range) }] : [];
  });
}

export type Basis = 'accuracy' | 'score';
export const basisValue = (summary: Summary, basis: Basis) =>
  (basis === 'accuracy' ? summary.accuracy : summary.aggregateScore);

/**
 * Strongest and weakest, only among those with enough evidence. MCQ results rank by accuracy;
 * where nothing has questions (written papers) they rank by score %.
 */
export function ranking<G extends Group>(stats: readonly Stat<G>[], minimum: { exams: number; attempted: number }) {
  const basis: Basis = stats.some((s) => s.summary.attempted > 0) ? 'accuracy' : 'score';
  const qualified = stats
    .filter((s) => s.summary.count >= minimum.exams
      && (basis === 'score' || s.summary.attempted >= minimum.attempted)
      && basisValue(s.summary, basis) !== null)
    .sort((a, b) => basisValue(b.summary, basis)! - basisValue(a.summary, basis)!
      || a.group.name.localeCompare(b.group.name));
  const top = qualified[0];
  const bottom = qualified[qualified.length - 1];
  // Naming one needs at least two that actually differ.
  const differ = top && bottom && basisValue(top.summary, basis)! > basisValue(bottom.summary, basis)!;
  return { basis, qualified, strongest: differ ? top : null, weakest: differ ? bottom : null };
}

/** Topics you answered wrongly most often, by count. */
export const mostWrong = <G extends Group>(stats: readonly Stat<G>[], limit = 5) =>
  stats.filter((s) => s.summary.totals.wrong > 0)
    .sort((a, b) => b.summary.totals.wrong - a.summary.totals.wrong || a.group.name.localeCompare(b.group.name))
    .slice(0, limit);
