import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { TrackId } from '@/config/tracks';
import {
  examObservations, inRange, inScope, subjectGroups, topicGroups,
} from '@/domain/analytics/observations';
import {
  readAnalyticsQuery, writeAnalyticsQuery, type AnalyticsQuery,
} from '@/domain/analytics/query';
import { compare, groupStats, summarize } from '@/domain/analytics/summary';
import { useExams } from '@/features/exams/ExamsProvider';
import { useSyllabus } from '@/features/syllabus/useSyllabus';

/** Everything an analytics view shows, for one track and one category. */
export function useAnalytics(fixedTrack?: TrackId) {
  const [params, setParams] = useSearchParams();
  const query = readAnalyticsQuery(params, fixedTrack);
  const { status, exams, unreadable, retry } = useExams();
  const syllabus = useSyllabus();

  const scoped = useMemo(() => inScope(exams, query), [exams, query.track, query.category, query.type, query.source]);
  const data = useMemo(() => {
    const range = { from: query.from, to: query.to };
    const topicName = (id: string) => syllabus.topics.find((t) => t.id === id)?.name ?? 'Deleted topic';
    const observations = examObservations(scoped);
    const inside = inRange(observations, range);
    return {
      range,
      inside,
      exams: inRange(scoped, range),
      summary: summarize(inside),
      change: compare(observations, range),
      subjects: groupStats(subjectGroups(scoped), range),
      topics: groupStats(topicGroups(scoped, topicName), range),
    };
  }, [scoped, query.from, query.to, syllabus.topics]);

  return {
    status: status === 'ready' && syllabus.status === 'error' ? 'error' as const : status,
    retry: () => { retry(); syllabus.retry(); },
    unreadable, query, data, scopedAll: exams.filter((e) => e.trackId === query.track),
    update: (change: Partial<AnalyticsQuery>) =>
      setParams(writeAnalyticsQuery({ ...query, ...change }, fixedTrack), { replace: true }),
  };
}

export type Analytics = ReturnType<typeof useAnalytics>;
