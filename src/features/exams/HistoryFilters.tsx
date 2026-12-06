import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CATEGORIES } from '@/config/categories';
import { TRACKS } from '@/config/tracks';
import { hasFilters, type HistoryQuery } from '@/domain/examHistory';
import { EXAM_TYPES } from '@/domain/models/exam';
import { TYPE_LABELS } from './SetupStep';

const Labelled = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
  <div className="space-y-1">
    <label htmlFor={id} className="block text-xs font-medium text-muted-foreground">{label}</label>
    {children}
  </div>
);

export function HistoryFilters({ query, options, onChange, onClear }: {
  query: HistoryQuery;
  options: { sources: string[]; subjects: { id: string; label: string }[] };
  onChange: (change: Partial<HistoryQuery>) => void;
  onClear: () => void;
}) {
  const select = (label: string, key: 'track' | 'category' | 'type' | 'source' | 'subject', all: string,
    choices: { id: string; label: string }[]) => (
    <Labelled id={`filter-${key}`} label={label}>
      <Select id={`filter-${key}`} value={query[key]}
        // Sources and subjects belong to a track, so changing track clears them.
        onChange={(e) => onChange({ [key]: e.target.value, ...(key === 'track' ? { source: '', subject: '' } : {}) })}>
        <option value="">{all}</option>
        {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        {/* A filter from the address that matches nothing must still be visible. */}
        {query[key] && !choices.some((c) => c.id === query[key]) && <option value={query[key]}>(not in your records)</option>}
      </Select>
    </Labelled>
  );

  return (
    <Card className="space-y-3 p-4" role="search" aria-label="Filter exams">
      <Input type="search" aria-label="Search by name, source or remark" placeholder="Search name, source or remark"
        value={query.q} onChange={(e) => onChange({ q: e.target.value })} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {select('Track', 'track', 'BCS and CSE', [...TRACKS])}
        {select('Category', 'category', 'All categories', [...CATEGORIES])}
        {select('Type', 'type', 'All types', EXAM_TYPES.map((id) => ({ id, label: TYPE_LABELS[id] })))}
        {select('Source', 'source', 'All sources', options.sources.map((s) => ({ id: s, label: s })))}
        {select('Subject', 'subject', 'All subjects', options.subjects)}
        <Labelled id="filter-from" label="From date">
          <Input id="filter-from" type="date" value={query.from} onChange={(e) => onChange({ from: e.target.value })} />
        </Labelled>
        <Labelled id="filter-to" label="To date">
          <Input id="filter-to" type="date" value={query.to} onChange={(e) => onChange({ to: e.target.value })} />
        </Labelled>
        {hasFilters(query) && <Button variant="ghost" className="self-end" onClick={onClear}>Clear filters</Button>}
      </div>
      {query.from && query.to && query.from > query.to && (
        <p role="alert" className="text-sm text-danger">The start date is after the end date.</p>
      )}
    </Card>
  );
}
