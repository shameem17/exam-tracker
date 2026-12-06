import { useState } from 'react';
import { Link } from 'react-router';
import { Choice } from '@/features/exams/fields';
import { BANDS, bandOf } from '@/config/analytics';
import { examPath } from '@/config/navigation';
import { formatNumber } from '@/domain/calculations/exam';
import { calendar, cellValue, type DayAggregate, type HeatMetric } from '@/domain/analytics/charts';
import type { DateRange } from '@/domain/analytics/observations';
import { cn } from '@/lib/utils';
import { ChartCard } from './ChartCard';

const METRICS: { id: HeatMetric; label: string; note: string }[] = [
  { id: 'activity', label: 'Exam activity', note: 'Number of exams on each day.' },
  { id: 'performance', label: 'Average performance', note: "A day's score: all marks won ÷ all marks available across that day's exams." },
  { id: 'accuracy', label: 'Daily accuracy', note: "A day's accuracy: all correct ÷ all attempted across that day's exams." },
];
const BAND_CLASS = { excellent: 'bg-success text-white', good: 'bg-band-good text-white', fair: 'bg-warning text-white', low: 'bg-danger text-white' } as const;
const ACTIVITY_CLASS = ['', 'bg-primary/40 text-foreground', 'bg-primary/70 text-white', 'bg-primary text-white'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function cellClass(value: number | null, metric: HeatMetric) {
  if (value === null) return 'bg-muted text-muted-foreground';
  if (metric === 'activity') return ACTIVITY_CLASS[Math.min(3, Math.max(1, value))]!;
  return BAND_CLASS[bandOf(value)!.id];
}

export function Heatmap({ days, range, today, weekStart }: {
  days: Map<string, DayAggregate>;
  range: DateRange;
  today: string;
  weekStart: number;
}) {
  const [metric, setMetric] = useState<HeatMetric>('performance');
  const [picked, setPicked] = useState<string | null>(null);
  const cal = calendar(range, today, weekStart);
  const info = METRICS.find((m) => m.id === metric)!;
  const order = Array.from({ length: 7 }, (_, i) => (weekStart + i) % 7);
  const text = (date: string) => {
    const value = cellValue(days.get(date), metric);
    const n = days.get(date)?.exams.length ?? 0;
    if (value === null) return `${date}: ${n === 0 ? 'no exam' : 'exam without data for this measure'}`;
    return `${date}: ${metric === 'activity' ? `${value} exam${value === 1 ? '' : 's'}` : `${formatNumber(value, '%')}, ${n} exam${n === 1 ? '' : 's'}`}`;
  };
  const shown = picked ? days.get(picked) : undefined;

  return (
    <ChartCard title="Heatmap" note={`${info.note} Gray means no data, not zero.`}>
      <div role="group" aria-label="Heatmap measure" className="flex flex-wrap gap-2">
        {METRICS.map((m) => <Choice key={m.id} selected={metric === m.id} onClick={() => setMetric(m.id)}>{m.label}</Choice>)}
      </div>
      {cal.capped && <p className="text-sm text-muted-foreground">Showing the most recent {cal.weeks.flat().filter(Boolean).length} days of the chosen dates.</p>}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1" role="grid" aria-label={`${info.label}, ${cal.start} to ${cal.end}`}>
          <div className="mr-1 grid grid-rows-[1rem_repeat(7,1.75rem)] gap-1 text-[10px] text-muted-foreground" aria-hidden>
            <span />{order.map((d) => <span key={d} className="flex items-center">{WEEKDAYS[d]}</span>)}
          </div>
          {cal.weeks.map((week, w) => {
            const first = week.find(Boolean);
            const month = first && (w === 0 || first.slice(5, 7) !== cal.weeks[w - 1]!.find(Boolean)!.slice(5, 7))
              ? MONTHS[Number(first.slice(5, 7)) - 1] : '';
            return (
              <div key={w} role="row" className="grid grid-rows-[1rem_repeat(7,1.75rem)] gap-1">
                <span className="h-4 text-[10px] whitespace-nowrap text-muted-foreground" aria-hidden>{month}</span>
                {week.map((date, d) => {
                  if (!date) return <span key={d} className="size-7" />;
                  const value = cellValue(days.get(date), metric);
                  return (
                    <button key={d} type="button" role="gridcell" title={text(date)} aria-label={text(date)}
                      aria-pressed={picked === date} onClick={() => setPicked(picked === date ? null : date)}
                      className={cn('size-7 rounded text-[10px] font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-primary',
                        cellClass(value, metric), picked === date && 'ring-2 ring-foreground')}>
                      {value === null ? '' : metric === 'activity' ? value : Math.round(value)}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Legend">
        {metric === 'activity' ? (
          <>
            <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-muted" /> No exam</span>
            <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-primary/40" /> 1</span>
            <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-primary/70" /> 2</span>
            <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-primary" /> 3 or more</span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1"><span className="size-3 rounded bg-muted" /> No data</span>
            {[...BANDS].reverse().map((b) => <span key={b.id} className="inline-flex items-center gap-1"><span className={cn('size-3 rounded', b.dot)} /> {b.label}</span>)}
          </>
        )}
        <span>The number in a square is the day's value.</span>
      </div>

      {picked && (
        <div role="status" className="rounded-md border border-border bg-muted/40 p-3 text-sm">
          <strong>{picked}</strong>
          {!shown ? <p>No exam on this day.</p> : (
            <>
              <p>
                {shown.exams.length} exam{shown.exams.length === 1 ? '' : 's'} · score {formatNumber(shown.score, '%')} · accuracy {formatNumber(shown.accuracy, '%')}
              </p>
              <ul className="list-disc pl-5">
                {shown.exams.map((e) => <li key={e.id}><Link className="text-primary hover:underline" to={examPath(e.id)}>{e.name}</Link></li>)}
              </ul>
            </>
          )}
        </div>
      )}
    </ChartCard>
  );
}
