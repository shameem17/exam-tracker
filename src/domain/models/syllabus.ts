import { z } from 'zod';
import { TRACK_IDS, type TrackId } from '../../config/tracks.ts';

export const NAME_MAX = 80;

export interface SubjectData {
  trackId: TrackId;
  name: string;
  order: number;
  active: boolean;
}
export interface TopicData extends SubjectData {
  subjectId: string;
}
export type Subject = SubjectData & { id: string };
export type Topic = TopicData & { id: string };

const subjectSchema = z.object({
  trackId: z.enum(TRACK_IDS),
  name: z.string().min(1).max(NAME_MAX),
  order: z.number().int().min(0),
  active: z.boolean(),
});
const topicSchema = subjectSchema.extend({ subjectId: z.string().min(1) });

/** Returns null for a malformed stored document instead of letting it into the app. */
export function parseSubject(id: string, data: unknown): Subject | null {
  const result = subjectSchema.safeParse(data);
  return result.success ? { id, ...result.data } : null;
}

export function parseTopic(id: string, data: unknown): Topic | null {
  const result = topicSchema.safeParse(data);
  return result.success ? { id, ...result.data } : null;
}
