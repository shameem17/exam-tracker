export const CATEGORY_IDS = ['daily', 'combined', 'full'] as const;
export type Category = (typeof CATEGORY_IDS)[number];

export const CATEGORIES: readonly { id: Category; label: string }[] = [
  { id: 'daily', label: 'Daily Exam' },
  { id: 'combined', label: 'Combined Exam' },
  { id: 'full', label: 'Full Model Test' },
];
