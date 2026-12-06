import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import { ANALYTICS, bandOf } from '@/config/analytics';
import { examPath } from '@/config/navigation';
import { formatNumber } from '@/domain/calculations/exam';
import type { Change, Summary } from '@/domain/analytics/summary';
import { cn } from '@/lib/utils';

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-3">
      <div>
        <h2 className="font-semibold">{title}</h2>
        {note && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {children}
    </section>
  );
}

export function Tile({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <Card className="space-y-1 p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}

/** A percentage with its band shown as a dot and a word, never colour alone. */
export function Percent({ value }: { value: number | null }) {
  const band = bandOf(value);
  const words = { excellent: 'Excellent', good: 'Good', fair: 'Fair', low: 'Low' } as const;
  if (!band) return <span>—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 tabular-nums">
      <span aria-hidden className={cn('inline-block size-2.5 rounded-full', band.dot)} />
      {formatNumber(value, '%')}
      <span className="text-xs text-muted-foreground">({words[band.id]})</span>
    </span>
  );
}

export function Evidence({ summary }: { summary: Summary }) {
  return (
    <p className="text-sm text-muted-foreground">
      Based on {summary.count} exam{summary.count === 1 ? '' : 's'}
      {summary.count > 0 && `, ${summary.firstDate} to ${summary.lastDate}`}.
      {summary.count > 0 && summary.count < ANALYTICS.subjectRanking.exams
        && ' This is too few to show a pattern.'}
    </p>
  );
}

export function ChangeNote({ change }: { change: Change }) {
  if (change.status === 'insufficient') {
    return (
      <p className="text-sm text-muted-foreground">
        Not enough exams to compare yet: {change.current} recent and {change.previous} earlier ({change.basis}); each side needs {ANALYTICS.change.minExams}.
      </p>
    );
  }
  const word = { improving: '↑ Improving', declining: '↓ Declining', steady: '→ Steady' }[change.direction];
  const signed = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${formatNumber(v)} points`);
  return (
    <p className="text-sm">
      <strong>{word}.</strong> Score {formatNumber(change.previous.aggregateScore, '%')} → {formatNumber(change.current.aggregateScore, '%')} ({signed(change.scoreDelta)})
      {change.accuracyDelta !== null && `, accuracy ${signed(change.accuracyDelta)}`}.
      <span className="text-muted-foreground"> {change.basis}.</span>
    </p>
  );
}

/** A plain line of score % per exam. Interactive charts arrive in Phase 8. */
export function Trend({ points }: { points: { id: string; label: string; value: number }[] }) {
  if (points.length < 2) {
    return <p className="text-sm text-muted-foreground">A trend needs at least two exams.</p>;
  }
  const W = 600;
  const H = 160;
  const low = Math.min(0, ...points.map((p) => p.value));
  const high = Math.max(100, ...points.map((p) => p.value));
  const x = (i: number) => 8 + (i * (W - 16)) / (points.length - 1);
  const y = (v: number) => H - 8 - ((v - low) / (high - low)) * (H - 24);
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return (
    <figure className="space-y-1">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" className="h-40 w-full text-primary"
        aria-label={`Score % per exam, from ${formatNumber(first.value, '%')} on ${first.label} to ${formatNumber(last.value, '%')} on ${last.label}`}>
        {[0, 60, 80, 100].filter((g) => g >= low && g <= high).map((g) => (
          <g key={g} transform="translate(0 0)">
            <line x1="0" x2={W} y1={y(g)} y2={y(g)} stroke="currentColor" className="text-border" strokeDasharray="3 4" />
            <text x={W - 2} y={y(g) - 3} textAnchor="end" fontSize="10" fill="currentColor" className="text-muted-foreground">{g}%</text>
          </g>
        ))}
        <polyline fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"
          points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => (
          <circle key={p.id} cx={x(i)} cy={y(p.value)} r="3" fill="currentColor"><title>{`${p.label}: ${formatNumber(p.value, '%')}`}</title></circle>
        ))}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Score % of each exam, oldest to newest ({points.length} exams, {first.label} to {last.label}).
      </figcaption>
    </figure>
  );
}

export function RecentExams({ rows }: { rows: { id: string; name: string; date: string; score: number | null }[] }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No exams in this view.</p>;
  return (
    <ul className="divide-y divide-border rounded-md border border-border bg-card">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
          <span className="min-w-0">
            <Link to={examPath(row.id)} className="font-medium break-words text-primary hover:underline">{row.name}</Link>
            <span className="ml-2 text-muted-foreground tabular-nums">{row.date}</span>
          </span>
          <Percent value={row.score} />
        </li>
      ))}
    </ul>
  );
}
