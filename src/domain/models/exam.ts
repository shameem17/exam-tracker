import { z } from 'zod';
import { CATEGORY_IDS } from '../../config/categories.ts';
import { TRACK_IDS } from '../../config/tracks.ts';
import { partTotals, skippedCount } from '../calculations/exam.ts';

export const EXAM_TYPES = ['mcq', 'subjective', 'mixed'] as const;
export const RESULTS = ['pass', 'fail', 'na'] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
export type ExamResult = (typeof RESULTS)[number];
export const LIMITS = { name: 200, source: 120, remark: 2000, subjectRemark: 500 } as const;
/** Allows for floating point noise when comparing sums of marks. */
export const EPSILON = 1e-6;

const count = z.number().int().min(0);
const amount = z.number().finite().min(0);

export function isRealDate(text: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const mcqSchema = z.object({ totalQuestions: count, correct: count, wrong: count })
  .refine((p) => p.correct + p.wrong <= p.totalQuestions, 'Correct + wrong is more than total questions.');
const writtenSchema = z.object({ totalMarks: amount.positive(), obtainedMarks: amount })
  .refine((p) => p.obtainedMarks <= p.totalMarks + EPSILON, 'Obtained marks are more than total marks.');

const topicSchema = z.object({
  topicId: z.string().min(1),
  topicName: z.string().min(1),
  mcq: mcqSchema.optional(),
  written: writtenSchema.optional(),
});

const subjectSchema = z.object({
  subjectId: z.string().min(1),
  subjectName: z.string().min(1),
  mcq: mcqSchema.optional(),
  written: writtenSchema.optional(),
  timeTakenMin: amount.optional(),
  remark: z.string().max(LIMITS.subjectRemark).optional(),
  topicIds: z.array(z.string().min(1)),
  topics: z.array(topicSchema),
});

const sameSet = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));

/** Validates every exam before it is written. Imports will use the same schema. */
export const examSchema = z.object({
  schemaVersion: z.literal(1),
  trackId: z.enum(TRACK_IDS),
  category: z.enum(CATEGORY_IDS),
  type: z.enum(EXAM_TYPES),
  name: z.string().min(1).max(LIMITS.name),
  date: z.string().refine(isRealDate, 'Not a real date.'),
  source: z.string().max(LIMITS.source),
  totalMarks: amount.positive(),
  totalQuestions: count.positive().optional(),
  durationMin: count.positive().optional(),
  timeTakenMin: amount.optional(),
  scoring: z.object({ marksPerQuestion: amount.positive(), negativePerWrong: amount }).optional(),
  rank: count.positive().optional(),
  result: z.enum(RESULTS),
  remark: z.string().max(LIMITS.remark).optional(),
  subjects: z.array(subjectSchema).min(1).max(50),
  subjectIds: z.array(z.string()),
  topicIds: z.array(z.string()).max(500),
  createdAt: z.number(),
  updatedAt: z.number(),
}).superRefine((exam, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
  const { subjects, type } = exam;

  if (exam.category === 'daily' && subjects.length !== 1) fail('A Daily Exam has exactly one subject.');
  if (exam.category === 'combined' && subjects.length < 2) fail('A Combined Exam needs two or more subjects.');
  if (!sameSet(exam.subjectIds, subjects.map((s) => s.subjectId))) fail('Subject list does not match.');
  if (!sameSet(exam.topicIds, subjects.flatMap((s) => s.topicIds))) fail('Topic list does not match.');
  if (type !== 'subjective' && !exam.scoring) fail('Marking scheme is missing.');

  for (const subject of subjects) {
    const { mcq, written, topics } = subject;
    if (!mcq && !written) fail(`${subject.subjectName} has no result.`);
    if (type === 'mcq' && written) fail('An MCQ exam cannot have written marks.');
    if (type === 'subjective' && mcq) fail('A subjective exam cannot have question counts.');
    if (!sameSet(topics.map((t) => t.topicId), topics.map((t) => t.topicId).filter((id) => subject.topicIds.includes(id)))) {
      fail('A topic result is not tagged on its subject.');
    }
    // Whatever the topics leave over must never be negative.
    const sum = (pick: (t: (typeof topics)[number]) => number) => topics.reduce((n, t) => n + pick(t), 0);
    if (sum((t) => t.mcq?.correct ?? 0) > (mcq?.correct ?? 0)
      || sum((t) => t.mcq?.wrong ?? 0) > (mcq?.wrong ?? 0)
      || sum((t) => (t.mcq ? skippedCount(t.mcq) : 0)) > (mcq ? skippedCount(mcq) : 0)
      || sum((t) => t.written?.totalMarks ?? 0) > (written?.totalMarks ?? 0) + EPSILON
      || sum((t) => t.written?.obtainedMarks ?? 0) > (written?.obtainedMarks ?? 0) + EPSILON) {
      fail(`Topic results exceed ${subject.subjectName}.`);
    }
  }

  const questions = subjects.reduce((n, s) => n + (s.mcq?.totalQuestions ?? 0), 0);
  const marks = subjects.reduce((n, s) => n + partTotals(s.mcq, s.written, exam.scoring).marks, 0);
  if (exam.totalQuestions !== undefined && questions > exam.totalQuestions) fail('Subject questions exceed the exam total.');
  if (marks > exam.totalMarks + EPSILON) fail('Subject marks exceed the exam total.');
});

export type ExamData = z.infer<typeof examSchema>;
export type SubjectResult = ExamData['subjects'][number];
export type TopicResult = SubjectResult['topics'][number];
export type Exam = ExamData & { id: string };
