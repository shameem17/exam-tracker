import { TrackSwitcher } from '@/components/common/TrackSwitcher';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CATEGORIES } from '@/config/categories';
import type { TrackId } from '@/config/tracks';
import type { AnalyticsQuery } from '@/domain/analytics/query';
import { lastDays } from '@/domain/analytics/summary';
import { localDate } from '@/domain/examForm';
import { EXAM_TYPES } from '@/domain/models/exam';
import { TYPE_LABELS } from '@/features/exams/SetupStep';
import { Choice } from '@/features/exams/fields';

export function AnalyticsFilters({ query, fixedTrack, sources, showDetail, onChange }: {
  query: AnalyticsQuery;
  fixedTrack?: TrackId;
  sources: string[];
  /** Exam type and source filters. */
  showDetail: boolean;
  onChange: (change: Partial<AnalyticsQuery>) => void;
}) {
  const today = localDate(new Date());
  const preset = (days: number) => onChange(lastDays(today, days));
  return (
    <Card className="space-y-3 p-4" role="search" aria-label="Analytics filters">
      <div className="flex flex-wrap items-center gap-3">
        {!fixedTrack && <TrackSwitcher value={query.track} onChange={(track) => onChange({ track, source: '' })} />}
        <div role="group" aria-label="Exam category" className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Choice key={c.id} selected={query.category === c.id} onClick={() => onChange({ category: c.id })}>{c.label}</Choice>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="a-from" className="block text-xs font-medium text-muted-foreground">From</label>
          <Input id="a-from" type="date" value={query.from} onChange={(e) => onChange({ from: e.target.value })} />
        </div>
        <div className="space-y-1">
          <label htmlFor="a-to" className="block text-xs font-medium text-muted-foreground">To</label>
          <Input id="a-to" type="date" value={query.to} onChange={(e) => onChange({ to: e.target.value })} />
        </div>
        <Button variant="outline" onClick={() => preset(30)}>Last 30 days</Button>
        <Button variant="outline" onClick={() => preset(90)}>Last 90 days</Button>
        {(query.from || query.to) && <Button variant="ghost" onClick={() => onChange({ from: '', to: '' })}>All time</Button>}
        {showDetail && (
          <>
            <div className="space-y-1">
              <label htmlFor="a-type" className="block text-xs font-medium text-muted-foreground">Exam type</label>
              <Select id="a-type" value={query.type} onChange={(e) => onChange({ type: e.target.value as AnalyticsQuery['type'] })}>
                <option value="">All types</option>
                {EXAM_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABELS[t]}</option>)}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="a-source" className="block text-xs font-medium text-muted-foreground">Source</label>
              <Select id="a-source" value={query.source} onChange={(e) => onChange({ source: e.target.value })}>
                <option value="">All sources</option>
                {sources.map((s) => <option key={s} value={s}>{s}</option>)}
                {query.source && !sources.includes(query.source) && <option value={query.source}>{query.source}</option>}
              </Select>
            </div>
          </>
        )}
      </div>
      {query.from && query.to && query.from > query.to && (
        <p role="alert" className="text-sm text-danger">The start date is after the end date.</p>
      )}
    </Card>
  );
}
