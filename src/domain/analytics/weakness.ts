// Weakness detection. Every flag is a plain rule over recorded numbers, never a prediction.
// Items without enough evidence are listed separately and are never ranked or flagged.
import { ANALYTICS } from '../../config/analytics.ts';
import { formatNumber } from '../calculations/exam.ts';
import { inRange, type DateRange } from './observations.ts';
import { basisValue, scoreOf, type Basis, type Stat } from './summary.ts';

export type FlagId = 'low' | 'declining' | 'skips' | 'inconsistent';

export interface Flag { id: FlagId; text: string }

export interface WeakItem {
  stat: Stat;
  /** Accuracy for MCQ results, score % for written papers. */
  value: number;
  flags: Flag[];
  /** Days since it was last practised, when `today` is known. */
  daysSince: number | null;
  stale: boolean;
}

export interface WeaknessReport {
  basis: Basis;
  /** Qualified and flagged: worst first. */
  weak: WeakItem[];
  /** Qualified and not flagged. */
  fine: WeakItem[];
  /** Not enough exams or attempted questions to judge. */
  insufficient: Stat[];
}

const DAY = 86_400_000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Population standard deviation, or null with fewer than two values. */
export function spread(values: readonly number[]): number | null {
  if (values.length < 2) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length);
}

export function weaknessReport(
  stats: readonly Stat[],
  minimum: { exams: number; attempted: number },
  range: DateRange,
  today: string,
): WeaknessReport {
  const rules = ANALYTICS.weakness;
  const basis: Basis = stats.some((s) => s.summary.attempted > 0) ? 'accuracy' : 'score';
  const noun = basis === 'accuracy' ? 'accuracy' : 'score';
  const weak: WeakItem[] = [];
  const fine: WeakItem[] = [];
  const insufficient: Stat[] = [];

  for (const stat of stats) {
    const { summary, change } = stat;
    const value = basisValue(summary, basis);
    const enough = summary.count >= minimum.exams
      && (basis === 'score' || summary.attempted >= minimum.attempted) && value !== null;
    if (!enough) { insufficient.push(stat); continue; }

    const flags: Flag[] = [];
    if (value < rules.below) flags.push({ id: 'low', text: `Low ${noun}: ${formatNumber(value, '%')} (below ${rules.below}%).` });
    if (change.status === 'ok' && change.direction === 'declining') {
      flags.push({ id: 'declining', text: `Declining: score ${formatNumber(change.previous.aggregateScore, '%')} to ${formatNumber(change.current.aggregateScore, '%')}.` });
    }
    if (summary.skipRate !== null && summary.skipRate >= rules.highSkip) {
      flags.push({ id: 'skips', text: `Skips ${formatNumber(summary.skipRate, '%')} of questions (${rules.highSkip}% or more).` });
    }
    const scores = inRange(stat.group.observations, range).flatMap((o) => { const s = scoreOf(o); return s === null ? [] : [s]; });
    const deviation = spread(scores);
    if (deviation !== null && deviation >= rules.spread) {
      flags.push({ id: 'inconsistent', text: `Inconsistent: exam scores vary by about ${formatNumber(deviation)} points.` });
    }

    const daysSince = today ? Math.round((time(today) - time(summary.lastDate)) / DAY) : null;
    const item: WeakItem = { stat, value, flags, daysSince, stale: daysSince !== null && daysSince >= rules.staleDays };
    (flags.length ? weak : fine).push(item);
  }

  const byName = (a: WeakItem, b: WeakItem) => a.stat.group.name.localeCompare(b.stat.group.name);
  weak.sort((a, b) => b.flags.length - a.flags.length || a.value - b.value || byName(a, b));
  fine.sort((a, b) => a.value - b.value || byName(a, b));
  insufficient.sort((a, b) => a.group.name.localeCompare(b.group.name));
  return { basis, weak, fine, insufficient };
}
