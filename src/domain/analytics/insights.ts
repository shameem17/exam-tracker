// Short statements that follow directly from recorded numbers, each with its evidence.
import { ANALYTICS } from '../../config/analytics.ts';
import { formatNumber } from '../calculations/exam.ts';
import { ranking, type Stat } from './summary.ts';

export interface Insight {
  text: string;
  evidence: string;
}

const percent = (value: number | null) => formatNumber(value, '%');
const evidence = ({ summary }: Stat) =>
  `${summary.count} exams, ${summary.firstDate} to ${summary.lastDate}${summary.attempted ? `, ${summary.attempted} attempted questions` : ''}`;

export function needsAttention(stats: readonly Stat[]): Insight[] {
  const { basis, qualified, weakest } = ranking(stats, ANALYTICS.subjectRanking);
  const out: Insight[] = [];
  if (weakest) {
    const value = basis === 'accuracy' ? weakest.summary.accuracy : weakest.summary.aggregateScore;
    out.push({
      text: `${weakest.group.name} has your lowest ${basis === 'accuracy' ? 'accuracy' : 'score'}: ${percent(value)}.`,
      evidence: evidence(weakest),
    });
  }
  const highest = (rate: 'wrongRate' | 'skipRate') =>
    qualified.length < 2 ? undefined : [...qualified]
      .filter((s) => (s.summary[rate] ?? 0) > 0)
      .sort((a, b) => b.summary[rate]! - a.summary[rate]!)[0];
  const wrong = highest('wrongRate');
  if (wrong) {
    out.push({
      text: `${wrong.group.name} has the highest share of wrong answers: ${percent(wrong.summary.wrongRate)} of questions.`,
      evidence: evidence(wrong),
    });
  }
  const skipped = highest('skipRate');
  if (skipped) {
    out.push({
      text: `You skip most in ${skipped.group.name}: ${percent(skipped.summary.skipRate)} of questions.`,
      evidence: evidence(skipped),
    });
  }
  for (const { group, change } of stats) {
    if (change.status === 'ok' && change.direction === 'declining') {
      out.push({
        text: `${group.name} is declining: score ${percent(change.previous.aggregateScore)} to ${percent(change.current.aggregateScore)}.`,
        evidence: `${change.basis} (${change.current.count} and ${change.previous.count} exams)`,
      });
    }
  }
  return out;
}
