// Search, filtering, sorting and paging of recorded exams. No React or Firebase.
import { CATEGORY_IDS, type Category } from '../config/categories.ts';
import { TRACK_IDS, type TrackId } from '../config/tracks.ts';
import { accuracy, partTotals, scorePercentage, sumTotals, type Totals } from './calculations/exam.ts';
import { EXAM_TYPES, type Exam, type ExamType } from './models/exam.ts';

export interface ExamRow {
  exam: Exam;
  totals: Totals;
  /** Against the full exam marks. */
  score: number | null;
  accuracy: number | null;
}

export function toRow(exam: Exam): ExamRow {
  const totals = sumTotals(exam.subjects.map((s) => partTotals(s.mcq, s.written, exam.scoring)));
  return {
    exam, totals,
    score: scorePercentage(totals.obtained, exam.totalMarks),
    accuracy: accuracy(totals.correct, totals.wrong),
  };
}

export const SORT_KEYS = ['date', 'name', 'score', 'accuracy', 'rank'] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type SortDirection = 'asc' | 'desc';

export interface HistoryQuery {
  q: string;
  track: TrackId | '';
  category: Category | '';
  type: ExamType | '';
  source: string;
  subject: string;
  from: string;
  to: string;
  sort: SortKey;
  dir: SortDirection;
  page: number;
}

export const EMPTY_QUERY: HistoryQuery = {
  q: '', track: '', category: '', type: '', source: '', subject: '', from: '', to: '',
  sort: 'date', dir: 'desc', page: 1,
};

const FILTER_KEYS = ['q', 'track', 'category', 'type', 'source', 'subject', 'from', 'to'] as const;

const oneOf = <T extends string, F>(list: readonly T[], value: string | null, fallback: F): T | F =>
  list.find((item) => item === value) ?? fallback;

/** The query lives in the address bar, so going back keeps your filters. Bad values are ignored. */
export function readQuery(params: { get(name: string): string | null }): HistoryQuery {
  const date = (name: string) => (/^\d{4}-\d{2}-\d{2}$/.test(params.get(name) ?? '') ? params.get(name)! : '');
  const page = Number(params.get('page'));
  return {
    q: params.get('q') ?? '',
    track: oneOf(TRACK_IDS, params.get('track'), ''),
    category: oneOf(CATEGORY_IDS, params.get('category'), ''),
    type: oneOf(EXAM_TYPES, params.get('type'), ''),
    source: params.get('source') ?? '',
    subject: params.get('subject') ?? '',
    from: date('from'),
    to: date('to'),
    sort: oneOf(SORT_KEYS, params.get('sort'), 'date' as const),
    dir: params.get('dir') === 'asc' ? 'asc' : 'desc',
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

/** Only values that differ from the default. */
export function writeQuery(query: HistoryQuery): Record<string, string> {
  return Object.fromEntries(Object.entries(query)
    .filter(([key, value]) => value !== EMPTY_QUERY[key as keyof HistoryQuery])
    .map(([key, value]) => [key, String(value)]));
}

export const hasFilters = (query: HistoryQuery) => FILTER_KEYS.some((key) => query[key] !== '');

export function filterRows(rows: readonly ExamRow[], query: HistoryQuery): ExamRow[] {
  const words = query.q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(({ exam }) => {
    const text = `${exam.name} ${exam.source} ${exam.remark ?? ''}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word))
      && (!query.track || exam.trackId === query.track)
      && (!query.category || exam.category === query.category)
      && (!query.type || exam.type === query.type)
      && (!query.source || exam.source === query.source)
      && (!query.subject || exam.subjectIds.includes(query.subject))
      && (!query.from || exam.date >= query.from)
      && (!query.to || exam.date <= query.to);
  });
}

/** Missing values stay at the bottom in both directions; ties show the newest first. */
export function sortRows(rows: readonly ExamRow[], key: SortKey, dir: SortDirection): ExamRow[] {
  const value = (row: ExamRow): string | number | null =>
    key === 'date' ? row.exam.date
      : key === 'name' ? row.exam.name.toLocaleLowerCase()
        : key === 'rank' ? row.exam.rank ?? null
          : row[key];
  const newest = (a: ExamRow, b: ExamRow) =>
    b.exam.date.localeCompare(a.exam.date) || b.exam.createdAt - a.exam.createdAt;
  return [...rows].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return x === y ? newest(a, b) : x === null ? 1 : -1;
    const order = typeof x === 'number' ? x - (y as number) : x.localeCompare(y as string);
    if (order !== 0) return dir === 'asc' ? order : -order;
    // Same date: follow the chosen direction by time of entry.
    return key === 'date' && dir === 'asc' ? -newest(a, b) : newest(a, b);
  });
}

export const PAGE_SIZE = 20;

export function paginate<T>(items: readonly T[], page: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { items: items.slice((current - 1) * size, current * size), page: current, pages };
}

/** Choices that actually occur in your records, within the selected track. */
export function filterOptions(exams: readonly Exam[], track: TrackId | '') {
  const scoped = exams.filter((e) => !track || e.trackId === track);
  const sources = [...new Set(scoped.map((e) => e.source).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const names = new Map<string, { name: string; trackId: TrackId; date: string }>();
  for (const exam of scoped) {
    for (const s of exam.subjects) {
      // The most recent spelling wins after a rename.
      const known = names.get(s.subjectId);
      if (!known || exam.date >= known.date) {
        names.set(s.subjectId, { name: s.subjectName, trackId: exam.trackId, date: exam.date });
      }
    }
  }
  const subjects = [...names]
    .map(([id, { name, trackId }]) => ({ id, label: track ? name : `${trackId.toUpperCase()}: ${name}` }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return { sources, subjects };
}
