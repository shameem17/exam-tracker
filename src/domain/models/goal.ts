import { z } from 'zod';
import { CATEGORY_IDS } from '../../config/categories.ts';
import { TRACK_IDS } from '../../config/tracks.ts';

export const GOAL_KINDS = ['exams', 'accuracy', 'score'] as const;
export const GOAL_PERIODS = ['week', 'month'] as const;
export const GOAL_SCOPES = ['overall', 'subject', 'topic'] as const;

export type GoalKind = (typeof GOAL_KINDS)[number];

export const GOAL_LIMITS = { examsMax: 1000 } as const;

/** One recurring target for one track and one category. Progress is never stored; it is computed. */
export const goalSchema = z.strictObject({
  schemaVersion: z.literal(1),
  trackId: z.enum(TRACK_IDS),
  category: z.enum(CATEGORY_IDS),
  kind: z.enum(GOAL_KINDS),
  period: z.enum(GOAL_PERIODS),
  scope: z.enum(GOAL_SCOPES),
  subjectId: z.string().min(1).max(200).optional(),
  topicId: z.string().min(1).max(200).optional(),
  target: z.number().finite().positive(),
  active: z.boolean(),
  createdAt: z.number().finite(),
  updatedAt: z.number().finite(),
}).superRefine((goal, ctx) => {
  const issue = (message: string, path: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
  if (goal.scope === 'overall' && (goal.subjectId || goal.topicId)) issue('An overall goal has no subject or topic.', 'scope');
  if (goal.scope === 'subject' && (!goal.subjectId || goal.topicId)) issue('A subject goal needs a subject only.', 'subjectId');
  if (goal.scope === 'topic' && (!goal.subjectId || !goal.topicId)) issue('A topic goal needs a subject and a topic.', 'topicId');
  if (goal.kind === 'exams') {
    if (!Number.isInteger(goal.target) || goal.target > GOAL_LIMITS.examsMax) issue(`Use a whole number up to ${GOAL_LIMITS.examsMax}.`, 'target');
  } else if (goal.target > 100) issue('A percentage target cannot exceed 100.', 'target');
});

export type GoalData = z.infer<typeof goalSchema>;
export type Goal = GoalData & { id: string };
