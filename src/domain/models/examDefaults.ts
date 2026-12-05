import { z } from 'zod';

const positive = z.number().finite().positive();

export const examDefaultsSchema = z.object({
  totalMarks: positive.optional(),
  totalQuestions: positive.int().optional(),
  durationMin: positive.int().optional(),
  marksPerQuestion: positive.optional(),
  /** 0 means "no negative marking"; absent means "not set". */
  negativePerWrong: z.number().finite().min(0).optional(),
});

export type ExamDefaults = z.infer<typeof examDefaultsSchema>;
export type DefaultField = keyof ExamDefaults;

export function parseExamDefaults(data: unknown): ExamDefaults | null {
  const result = examDefaultsSchema.safeParse(data);
  return result.success ? result.data : null;
}
