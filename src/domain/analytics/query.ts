import { CATEGORY_IDS } from '../../config/categories.ts';
import { TRACK_IDS, type TrackId } from '../../config/tracks.ts';
import { EXAM_TYPES } from '../models/exam.ts';
import type { DateRange, Scope } from './observations.ts';

export type AnalyticsQuery = Scope & DateRange;

export const DEFAULT_ANALYTICS: AnalyticsQuery = {
  track: 'bcs', category: 'daily', type: '', source: '', from: '', to: '',
};

const pick = <T extends string>(list: readonly T[], value: string | null, fallback: T): T =>
  list.find((item) => item === value) ?? fallback;
const date = (value: string | null) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? value! : '');

/** The view lives in the address bar. Unknown values fall back to the defaults. */
export function readAnalyticsQuery(params: { get(name: string): string | null }, fixedTrack?: TrackId): AnalyticsQuery {
  return {
    track: fixedTrack ?? pick(TRACK_IDS, params.get('track'), DEFAULT_ANALYTICS.track),
    category: pick(CATEGORY_IDS, params.get('category'), DEFAULT_ANALYTICS.category),
    type: pick(['', ...EXAM_TYPES] as const, params.get('type'), ''),
    source: params.get('source') ?? '',
    from: date(params.get('from')),
    to: date(params.get('to')),
  };
}

export function writeAnalyticsQuery(query: AnalyticsQuery, fixedTrack?: TrackId): Record<string, string> {
  return Object.fromEntries(Object.entries(query)
    .filter(([key, value]) => value !== DEFAULT_ANALYTICS[key as keyof AnalyticsQuery] && !(key === 'track' && fixedTrack))
    .map(([key, value]) => [key, String(value)]));
}

export const subjectAnalyticsPath = (base: string, id: string, query: AnalyticsQuery) =>
  `${base}/${encodeURIComponent(id)}?${new URLSearchParams({ ...writeAnalyticsQuery(query), track: query.track })}`;
