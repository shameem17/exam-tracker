// Every threshold used by dashboards and analytics lives here.
export const ANALYTICS = {
  /** A subject is ranked as strongest or weakest only with at least this much behind it. */
  subjectRanking: { exams: 3, attempted: 30 },
  topicRanking: { exams: 3, attempted: 20 },
  /** Improving or declining needs this many exams on each side and this large a change. */
  change: { window: 5, minExams: 3, points: 5 },
  recentExams: 5,
  weakness: {
    /** Accuracy (or score for written papers) below this is a weak result. Matches the red band. */
    below: 60,
    /** Skipping at least this share of questions is flagged. */
    highSkip: 20,
    /** Exam scores spread (standard deviation, points) at or above this is flagged as inconsistent. */
    spread: 15,
    /** Not practised for this many days is noted next to a weak item. */
    staleDays: 14,
  },
  heatmap: {
    /** Weeks shown when no dates are chosen. */
    defaultWeeks: 26,
    maxDays: 371,
    /** 0 = Sunday ... 6 = Saturday. Bangladesh weeks start on Saturday. */
    weekStart: 6,
  },
} as const;

/** Highest first. A value belongs to the first band whose minimum it reaches. */
export const BANDS = [
  { id: 'excellent', min: 90, label: '90+', dot: 'bg-success' },
  { id: 'good', min: 80, label: '80–89', dot: 'bg-band-good' },
  { id: 'fair', min: 60, label: '60–79', dot: 'bg-warning' },
  { id: 'low', min: -Infinity, label: 'Below 60', dot: 'bg-danger' },
] as const;

export const bandOf = (value: number | null) => (value === null ? null : BANDS.find((b) => value >= b.min)!);
