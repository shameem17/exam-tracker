// The only place starting values live. Anything not listed stays blank for you to fill in.
// Once you save a set of defaults in Settings, your saved version replaces these.
import type { ExamDefaults } from '../domain/models/examDefaults.ts';

export const STARTING_DEFAULTS: Readonly<Record<string, ExamDefaults>> = {
  bcs_full: { totalMarks: 200, durationMin: 90 },
};
