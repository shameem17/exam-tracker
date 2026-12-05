// Pure rules for exam defaults. No React or Firebase.
import type { Category } from '../config/categories.ts';
import { STARTING_DEFAULTS } from '../config/examDefaults.ts';
import type { TrackId } from '../config/tracks.ts';
import type { DefaultField, ExamDefaults } from './models/examDefaults.ts';

export const DEFAULT_FIELDS: readonly { key: DefaultField; label: string; whole: boolean; allowZero: boolean }[] = [
  { key: 'totalMarks', label: 'Total marks', whole: false, allowZero: false },
  { key: 'totalQuestions', label: 'Total questions', whole: true, allowZero: false },
  { key: 'durationMin', label: 'Duration (minutes)', whole: true, allowZero: false },
  { key: 'marksPerQuestion', label: 'Marks per question', whole: false, allowZero: false },
  { key: 'negativePerWrong', label: 'Negative marks per wrong answer', whole: false, allowZero: true },
];

export type FieldValues = Record<DefaultField, string>;

export const defaultsId = (trackId: TrackId, category: Category) => `${trackId}_${category}`;

/** A saved record wins completely, so a field you cleared stays cleared. */
export function effectiveDefaults(id: string, saved: Readonly<Record<string, ExamDefaults>>): ExamDefaults {
  return saved[id] ?? STARTING_DEFAULTS[id] ?? {};
}

export function toFieldValues(defaults: ExamDefaults): FieldValues {
  const text = (value: number | undefined) => (value === undefined ? '' : String(value));
  return {
    totalMarks: text(defaults.totalMarks),
    totalQuestions: text(defaults.totalQuestions),
    durationMin: text(defaults.durationMin),
    marksPerQuestion: text(defaults.marksPerQuestion),
    negativePerWrong: text(defaults.negativePerWrong),
  };
}

export type ParsedDefaults =
  | { ok: true; data: ExamDefaults }
  | { ok: false; errors: Partial<Record<DefaultField, string>> };

/** Blank means "not set" and is left out; it is never turned into zero. */
export function parseFieldValues(values: FieldValues): ParsedDefaults {
  const data: ExamDefaults = {};
  const errors: Partial<Record<DefaultField, string>> = {};
  for (const { key, whole, allowZero } of DEFAULT_FIELDS) {
    const text = values[key].trim();
    if (text === '') continue;
    const value = /^(\d+(\.\d*)?|\.\d+)$/.test(text) ? Number(text) : NaN;
    if (!Number.isFinite(value)) errors[key] = 'Enter a number such as 1 or 0.5.';
    else if (value === 0 && !allowZero) errors[key] = 'Must be more than 0.';
    else if (whole && !Number.isInteger(value)) errors[key] = 'Use a whole number.';
    else data[key] = value;
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, data };
}

/** Warnings never block saving: not every paper follows the same scheme. */
export function defaultsWarnings({ totalMarks, totalQuestions, marksPerQuestion, negativePerWrong }: ExamDefaults) {
  const warnings: string[] = [];
  if (totalMarks !== undefined && totalQuestions !== undefined && marksPerQuestion !== undefined) {
    const product = Math.round(totalQuestions * marksPerQuestion * 100) / 100;
    if (product !== totalMarks) {
      warnings.push(`Questions × marks per question is ${product}, but total marks is ${totalMarks}.`);
    }
  }
  if (negativePerWrong !== undefined && marksPerQuestion !== undefined && negativePerWrong > marksPerQuestion) {
    warnings.push('The negative mark is larger than the marks per question.');
  }
  return warnings;
}

/** For the exam form: fills fields you have not typed in and never touches the ones you have. */
export function applyDefaults(
  current: FieldValues, touched: ReadonlySet<DefaultField>, defaults: ExamDefaults,
): FieldValues {
  const next = toFieldValues(defaults);
  for (const key of touched) next[key] = current[key];
  return next;
}

/** Fields you typed that differ from the new defaults, so the form can ask before replacing. */
export function conflictingFields(
  current: FieldValues, touched: ReadonlySet<DefaultField>, defaults: ExamDefaults,
): DefaultField[] {
  const next = toFieldValues(defaults);
  return DEFAULT_FIELDS.map((f) => f.key).filter(
    (key) => touched.has(key) && next[key] !== '' && current[key].trim() !== next[key]);
}
