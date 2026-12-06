import { accuracy, formatNumber, scorePercentage, type Totals } from '@/domain/calculations/exam';
import type { ExamType } from '@/domain/models/exam';

/** `outOf` is the marks the score percentage is measured against. */
export function figureItems(type: ExamType, t: Totals, outOf: number): [string, string][] {
  const empty = t.marks === 0 && t.questions === 0;
  const marks: [string, string][] = [
    ['Obtained', empty ? '—' : `${formatNumber(t.obtained)} / ${formatNumber(outOf)}`],
    ['Score %', empty ? '—' : formatNumber(scorePercentage(t.obtained, outOf), '%')],
  ];
  if (type === 'subjective') return marks;
  const count = (n: number) => (t.questions === 0 ? '—' : formatNumber(n));
  return [
    ['Correct', count(t.correct)], ['Wrong', count(t.wrong)], ['Skipped', count(t.skipped)],
    ['Accuracy', formatNumber(accuracy(t.correct, t.wrong), '%')],
    ['Negative', count(t.negative)],
    ...marks,
  ];
}
