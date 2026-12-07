// Plain-language wording for goals, shared by the list, the form and the tests.
import { CATEGORIES } from '../config/categories.ts';
import { formatNumber } from './calculations/exam.ts';
import type { Goal } from './models/goal.ts';

const PERIOD_WORD = { week: 'week', month: 'month' } as const;

export const targetText = (goal: Pick<Goal, 'kind' | 'target'>) =>
  (goal.kind === 'exams' ? `${goal.target} exam${goal.target === 1 ? '' : 's'}` : formatNumber(goal.target, '%'));

/** e.g. "Reach 75% accuracy in Algebra, every week (Daily Exam)". */
export function goalSentence(goal: Goal, names: { subject: string; topic: string }): string {
  const where = goal.scope === 'topic' ? ` in ${names.topic}` : goal.scope === 'subject' ? ` in ${names.subject}` : '';
  const category = CATEGORIES.find((c) => c.id === goal.category)!.label;
  const what = goal.kind === 'exams' ? `Take ${targetText(goal)}${where}`
    : `Reach ${targetText(goal)} ${goal.kind === 'accuracy' ? 'accuracy' : 'score'}${where}`;
  return `${what}, every ${PERIOD_WORD[goal.period]} (${category})`;
}
