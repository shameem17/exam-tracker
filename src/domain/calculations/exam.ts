// The only place exam arithmetic lives. Full precision here; round only for display.
export interface McqPart {
  totalQuestions: number;
  correct: number;
  wrong: number;
}
export interface WrittenPart {
  totalMarks: number;
  obtainedMarks: number;
}
export interface Scoring {
  marksPerQuestion: number;
  negativePerWrong: number;
}

export const skippedCount = (p: McqPart) => p.totalQuestions - p.correct - p.wrong;
export const negativeMarks = (p: McqPart, s: Scoring) => p.wrong * s.negativePerWrong;
export const mcqMarks = (p: McqPart, s: Scoring) => p.correct * s.marksPerQuestion - negativeMarks(p, s);

/** Correct out of attempted. Null when nothing was attempted. */
export function accuracy(correct: number, wrong: number): number | null {
  return correct + wrong > 0 ? (correct / (correct + wrong)) * 100 : null;
}

/** Obtained out of total marks. Can be negative. Null when there is no total. */
export function scorePercentage(obtained: number, total: number): number | null {
  return total > 0 ? (obtained / total) * 100 : null;
}

export interface Totals {
  questions: number;
  correct: number;
  wrong: number;
  skipped: number;
  negative: number;
  obtained: number;
  /** Maximum marks covered by these parts. */
  marks: number;
}

export const EMPTY_TOTALS: Totals = {
  questions: 0, correct: 0, wrong: 0, skipped: 0, negative: 0, obtained: 0, marks: 0,
};

export function partTotals(mcq?: McqPart, written?: WrittenPart, scoring?: Scoring): Totals {
  const totals = { ...EMPTY_TOTALS };
  if (mcq) {
    totals.questions = mcq.totalQuestions;
    totals.correct = mcq.correct;
    totals.wrong = mcq.wrong;
    totals.skipped = skippedCount(mcq);
    if (scoring) {
      totals.negative = negativeMarks(mcq, scoring);
      totals.obtained = mcqMarks(mcq, scoring);
      totals.marks = mcq.totalQuestions * scoring.marksPerQuestion;
    }
  }
  if (written) {
    totals.obtained += written.obtainedMarks;
    totals.marks += written.totalMarks;
  }
  return totals;
}

export function sumTotals(list: readonly Totals[]): Totals {
  const sum = { ...EMPTY_TOTALS };
  for (const item of list) {
    for (const key of Object.keys(sum) as (keyof Totals)[]) sum[key] += item[key];
  }
  return sum;
}

/** Display rounding: two decimals, trailing zeros dropped, "—" when undefined. */
export function formatNumber(value: number | null, suffix = ''): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const rounded = Math.round((value + Math.sign(value) * 1e-9) * 100) / 100;
  return `${rounded === 0 ? 0 : rounded}${suffix}`;
}
