// Everything the exam form decides, with no React or Firebase: state, validation and the saved record.
import type { Category } from '../config/categories.ts';
import type { TrackId } from '../config/tracks.ts';
import {
  partTotals, sumTotals, type McqPart, type Scoring, type Totals, type WrittenPart,
} from './calculations/exam.ts';
import {
  applyDefaults, conflictingFields, defaultsId, effectiveDefaults, toFieldValues, type FieldValues,
} from './examDefaults.ts';
import type { DefaultField, ExamDefaults } from './models/examDefaults.ts';
import {
  EPSILON, examSchema, isRealDate, LIMITS,
  type ExamData, type ExamResult, type ExamType, type SubjectResult, type TopicResult,
} from './models/exam.ts';
import type { Subject, Topic } from './models/syllabus.ts';
import { cleanName, sortByOrder } from './syllabus.ts';

export interface McqText { total: string; correct: string; wrong: string }
export interface WrittenText { total: string; obtained: string }
export interface PartsText { mcq: McqText; written: WrittenText }

export interface SubjectDraft extends PartsText {
  time: string;
  remark: string;
  /** Full Model Test only: this paper had nothing from the subject. */
  excluded: boolean;
  topicIds: string[];
  topics: Record<string, PartsText>;
}

export interface ExamForm {
  trackId: TrackId;
  category: Category;
  type: ExamType;
  name: string;
  date: string;
  source: string;
  result: ExamResult;
  rank: string;
  timeTaken: string;
  remark: string;
  config: FieldValues;
  /** Configuration fields you typed yourself; defaults never replace these. */
  touched: DefaultField[];
  /** Chosen subjects for Daily and Combined. Full Model Test ignores this. */
  selected: string[];
  drafts: Record<string, SubjectDraft>;
}

const emptyParts = (): PartsText => ({
  mcq: { total: '', correct: '', wrong: '' },
  written: { total: '', obtained: '' },
});

export const emptyDraft = (): SubjectDraft => ({
  ...emptyParts(), time: '', remark: '', excluded: false, topicIds: [], topics: {},
});

export const emptyTopicParts = emptyParts;

export function newExamForm(trackId: TrackId, category: Category, today: string): ExamForm {
  return {
    trackId, category, type: 'mcq', name: '', date: today, source: '', result: 'na',
    rank: '', timeTaken: '', remark: '', config: toFieldValues({}), touched: [], selected: [], drafts: {},
  };
}

/** Local calendar date, so an exam never moves a day because of time zones. */
export function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Subjects the form shows. Full Model Test always lists every active subject of the track. */
export function formSubjects(form: ExamForm, subjects: readonly Subject[]): Subject[] {
  const active = sortByOrder(subjects.filter((s) => s.trackId === form.trackId && s.active));
  return form.category === 'full' ? active : active.filter((s) => form.selected.includes(s.id));
}

export function hasSubjectEntries(form: ExamForm): boolean {
  return form.selected.length > 0 || Object.keys(form.drafts).length > 0;
}

type SavedDefaults = Record<string, ExamDefaults>;

/** The form as shown and saved: defaults fill every configuration field you have not typed. */
export function withDefaults(form: ExamForm, saved: SavedDefaults): ExamForm {
  const defaults = effectiveDefaults(defaultsId(form.trackId, form.category), saved);
  return { ...form, config: applyDefaults(form.config, new Set(form.touched), defaults) };
}

export interface Setup { trackId: TrackId; category: Category }

/** What a change of track or category would replace, so the form can ask first. */
export function setupImpact(form: ExamForm, next: Setup, saved: SavedDefaults) {
  const current = withDefaults(form, saved).config;
  const defaults = effectiveDefaults(defaultsId(next.trackId, next.category), saved);
  return {
    conflicts: conflictingFields(current, new Set(form.touched), defaults),
    losesSubjects: next.trackId !== form.trackId && hasSubjectEntries(form),
  };
}

export function changeSetup(form: ExamForm, next: Setup, replaceTyped: boolean): ExamForm {
  const sameTrack = next.trackId === form.trackId;
  const selected = sameTrack ? form.selected : [];
  return {
    ...form, ...next,
    touched: replaceTyped ? [] : form.touched,
    selected: next.category === 'daily' ? selected.slice(0, 1) : selected,
    drafts: sameTrack ? form.drafts : {},
  };
}

/** Reuses an existing spelling so "live mcq" and "Live MCQ" do not split statistics. */
export function normalizeSource(raw: string, known: readonly string[]): string {
  const source = cleanName(raw);
  return known.find((k) => k.toLocaleLowerCase() === source.toLocaleLowerCase()) ?? source;
}

export type Errors = Record<string, string>;

export interface SubjectSummary {
  subjectId: string;
  name: string;
  totals: Totals;
}

export interface FormCheck {
  errors: Errors;
  /** Never block saving. */
  warnings: string[];
  /** Parts of the paper not assigned to any subject; saving needs your confirmation. */
  gaps: string[];
  /** Live figures from whatever is filled in and valid so far. */
  summary: { subjects: SubjectSummary[]; overall: Totals };
  /** Present only when there are no errors. */
  data?: ExamData;
}

export const isDetailsError = (path: string) => !path.startsWith('subject');

interface Rule { required?: boolean; whole?: boolean; positive?: boolean }

function readNumber(text: string, path: string, errors: Errors, rule: Rule = {}): number | undefined {
  const trimmed = text.trim();
  if (trimmed === '') {
    if (rule.required) errors[path] = 'Required.';
    return undefined;
  }
  const value = /^(\d+(\.\d*)?|\.\d+)$/.test(trimmed) ? Number(trimmed) : NaN;
  if (!Number.isFinite(value)) errors[path] = 'Enter a number, 0 or more.';
  else if (rule.positive && value === 0) errors[path] = 'Must be more than 0.';
  else if (rule.whole && !Number.isInteger(value)) errors[path] = 'Use a whole number.';
  else return value;
  return undefined;
}

const anyFilled = (values: object) => Object.values(values).some((v) => String(v).trim() !== '');

function readMcq(text: McqText, path: string, errors: Errors): McqPart | undefined {
  const totalQuestions = readNumber(text.total, `${path}.total`, errors, { required: true, whole: true, positive: true });
  const correct = readNumber(text.correct, `${path}.correct`, errors, { required: true, whole: true });
  const wrong = readNumber(text.wrong, `${path}.wrong`, errors, { required: true, whole: true });
  if (totalQuestions === undefined || correct === undefined || wrong === undefined) return undefined;
  if (correct + wrong > totalQuestions) {
    errors[`${path}.wrong`] = 'Correct + wrong is more than total questions.';
    return undefined;
  }
  return { totalQuestions, correct, wrong };
}

function readWritten(text: WrittenText, path: string, errors: Errors): WrittenPart | undefined {
  const totalMarks = readNumber(text.total, `${path}.total`, errors, { required: true, positive: true });
  const obtainedMarks = readNumber(text.obtained, `${path}.obtained`, errors, { required: true });
  if (totalMarks === undefined || obtainedMarks === undefined) return undefined;
  if (obtainedMarks > totalMarks) {
    errors[`${path}.obtained`] = 'More than total marks.';
    return undefined;
  }
  return { totalMarks, obtainedMarks };
}

/** In a mixed exam either part may be left completely blank, but not both. */
function readParts(parts: PartsText, type: ExamType, path: string, errors: Errors, optional: boolean) {
  const wantMcq = type !== 'subjective';
  const wantWritten = type !== 'mcq';
  const mcqUsed = wantMcq && anyFilled(parts.mcq);
  const writtenUsed = wantWritten && anyFilled(parts.written);
  const neither = !mcqUsed && !writtenUsed;
  if (neither && optional) return {};
  return {
    mcq: mcqUsed || (wantMcq && neither) ? readMcq(parts.mcq, `${path}.mcq`, errors) : undefined,
    written: writtenUsed || (type === 'subjective' && neither)
      ? readWritten(parts.written, `${path}.written`, errors) : undefined,
  };
}

/** Drops absent values: Firestore refuses `undefined`. */
const compact = <T extends object>(value: T): T =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined && v !== '')) as T;

export function checkExamForm(
  form: ExamForm, subjects: readonly Subject[], topics: readonly Topic[],
  /** `createdAt` is given when editing, so the original is kept. */
  meta: { now: number; today: string; knownSources?: readonly string[]; createdAt?: number },
): FormCheck {
  const errors: Errors = {};
  const warnings: string[] = [];
  const gaps: string[] = [];
  const { type, category, config } = form;
  const usesQuestions = type !== 'subjective';

  const name = cleanName(form.name);
  const source = normalizeSource(form.source, meta.knownSources ?? []);
  const remark = form.remark.trim();
  if (!name) errors.name = 'Enter the exam name.';
  else if (name.length > LIMITS.name) errors.name = `Use ${LIMITS.name} characters or fewer.`;
  if (source.length > LIMITS.source) errors.source = `Use ${LIMITS.source} characters or fewer.`;
  if (remark.length > LIMITS.remark) errors.remark = `Use ${LIMITS.remark} characters or fewer.`;
  if (!isRealDate(form.date)) errors.date = 'Choose a date.';
  else if (form.date > meta.today) warnings.push('The exam date is in the future.');

  const totalMarks = readNumber(config.totalMarks, 'totalMarks', errors, { required: true, positive: true });
  const totalQuestions = usesQuestions
    ? readNumber(config.totalQuestions, 'totalQuestions', errors, { whole: true, positive: true }) : undefined;
  const durationMin = readNumber(config.durationMin, 'durationMin', errors, { whole: true, positive: true });
  const timeTakenMin = readNumber(form.timeTaken, 'timeTaken', errors);
  const rank = readNumber(form.rank, 'rank', errors, { whole: true, positive: true });

  let scoring: Scoring | undefined;
  if (usesQuestions) {
    const marksPerQuestion = readNumber(config.marksPerQuestion, 'marksPerQuestion', errors, { required: true, positive: true });
    const negativePerWrong = readNumber(config.negativePerWrong, 'negativePerWrong', errors, { required: true });
    if (marksPerQuestion !== undefined && negativePerWrong !== undefined) {
      scoring = { marksPerQuestion, negativePerWrong };
      if (negativePerWrong > marksPerQuestion) warnings.push('The negative mark is larger than the marks per question.');
    }
  }
  if (type === 'mcq' && scoring && totalQuestions !== undefined && totalMarks !== undefined
    && Math.abs(totalQuestions * scoring.marksPerQuestion - totalMarks) > EPSILON) {
    warnings.push('Total questions × marks per question does not equal total marks.');
  }
  if (timeTakenMin !== undefined && durationMin !== undefined && timeTakenMin > durationMin) {
    warnings.push('Time taken is longer than the exam duration.');
  }

  const chosen = formSubjects(form, subjects);
  const results: SubjectResult[] = [];
  const summary: SubjectSummary[] = [];
  let subjectTime = 0;

  for (const subject of chosen) {
    const draft = form.drafts[subject.id] ?? emptyDraft();
    if (category === 'full' && draft.excluded) continue;
    const path = `subject.${subject.id}`;
    // A Daily Exam's one subject is the whole paper, so its total need not be typed twice.
    let { mcq, written } = draft;
    if (category === 'daily') {
      if (usesQuestions && !mcq.total.trim() && totalQuestions !== undefined
        && (type === 'mcq' || mcq.correct.trim() || mcq.wrong.trim())) {
        mcq = { ...mcq, total: String(totalQuestions) };
      }
      if (type === 'subjective' && !written.total.trim() && totalMarks !== undefined) {
        written = { ...written, total: String(totalMarks) };
      }
    }
    const parts = readParts({ mcq, written }, type, path, errors, false);
    const time = readNumber(draft.time, `${path}.time`, errors);
    const subjectRemark = draft.remark.trim();
    if (subjectRemark.length > LIMITS.subjectRemark) errors[`${path}.remark`] = `Use ${LIMITS.subjectRemark} characters or fewer.`;
    subjectTime += time ?? 0;

    const subjectTopics = sortByOrder(topics.filter((t) => t.subjectId === subject.id));
    const tagged = subjectTopics.filter((t) => draft.topicIds.includes(t.id));
    const breakdown: TopicResult[] = [];
    for (const topic of tagged) {
      const text = draft.topics[topic.id] ?? emptyParts();
      const read = readParts(text, type, `${path}.topic.${topic.id}`, errors, true);
      if (read.mcq || read.written) {
        breakdown.push(compact({ topicId: topic.id, topicName: topic.name, mcq: read.mcq, written: read.written }));
      }
    }

    // Topics may cover less than the subject, never more.
    const total = (pick: (t: TopicResult) => number) => breakdown.reduce((n, t) => n + pick(t), 0);
    const skipped = (p?: McqPart) => (p ? p.totalQuestions - p.correct - p.wrong : 0);
    if (parts.mcq && (total((t) => t.mcq?.correct ?? 0) > parts.mcq.correct
      || total((t) => t.mcq?.wrong ?? 0) > parts.mcq.wrong
      || total((t) => skipped(t.mcq)) > skipped(parts.mcq))) {
      errors[`${path}.topics`] = 'Topic correct, wrong or skipped counts exceed the subject’s counts.';
    }
    if (parts.written && (total((t) => t.written?.totalMarks ?? 0) > parts.written.totalMarks + EPSILON
      || total((t) => t.written?.obtainedMarks ?? 0) > parts.written.obtainedMarks + EPSILON)) {
      errors[`${path}.topics`] = 'Topic marks exceed the subject’s marks.';
    }
    if (!parts.mcq && total((t) => t.mcq?.totalQuestions ?? 0) > 0) {
      errors[`${path}.topics`] = 'Enter the subject’s question counts before its topics.';
    }
    if (!parts.written && total((t) => t.written?.totalMarks ?? 0) > 0) {
      errors[`${path}.topics`] = 'Enter the subject’s written marks before its topics.';
    }

    summary.push({ subjectId: subject.id, name: subject.name, totals: partTotals(parts.mcq, parts.written, scoring) });
    results.push(compact({
      subjectId: subject.id, subjectName: subject.name, mcq: parts.mcq, written: parts.written,
      timeTakenMin: time, remark: subjectRemark, topicIds: tagged.map((t) => t.id), topics: breakdown,
    }));
  }

  if (category === 'daily' && results.length !== 1) errors.subjects = 'Choose one subject.';
  else if (category === 'combined' && results.length < 2) errors.subjects = 'Choose two or more subjects.';
  else if (results.length === 0) errors.subjects = 'There are no subjects to record. Add them in Subjects & Topics.';
  else if (results.length > 50) errors.subjects = 'An exam can hold at most 50 subjects.';

  const overall = sumTotals(summary.map((s) => s.totals));
  if (totalQuestions !== undefined) {
    if (overall.questions > totalQuestions) {
      errors.subjects = `Subjects have ${overall.questions} questions; the exam has ${totalQuestions}.`;
    } else if (overall.questions < totalQuestions) {
      gaps.push(`${totalQuestions - overall.questions} of ${totalQuestions} questions are not assigned to a subject.`);
    }
  }
  if (totalMarks !== undefined) {
    if (overall.marks > totalMarks + EPSILON) {
      errors.subjects = `Subjects add up to ${overall.marks} marks; the exam has ${totalMarks}.`;
    } else if (overall.marks < totalMarks - EPSILON) {
      gaps.push(`${Math.round((totalMarks - overall.marks) * 100) / 100} of ${totalMarks} marks are not assigned to a subject.`);
    }
  }
  if (timeTakenMin !== undefined && subjectTime > timeTakenMin + EPSILON) {
    warnings.push('Subject times add up to more than the total time taken.');
  }

  const check: FormCheck = { errors, warnings, gaps, summary: { subjects: summary, overall } };
  if (Object.keys(errors).length > 0) return check;

  const candidate = compact({
    schemaVersion: 1 as const, trackId: form.trackId, category, type, name, date: form.date,
    totalMarks: totalMarks!, totalQuestions, durationMin, timeTakenMin, scoring, rank,
    result: form.result, remark, subjects: results,
    subjectIds: results.map((s) => s.subjectId), topicIds: results.flatMap((s) => s.topicIds),
    createdAt: meta.createdAt ?? meta.now, updatedAt: meta.now,
  });
  // `source` is stored even when empty.
  const parsed = examSchema.safeParse({ ...candidate, source });
  if (parsed.success) check.data = parsed.data;
  else errors.subjects = parsed.error.issues[0]?.message ?? 'This exam is not valid.';
  return check;
}
