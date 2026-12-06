import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import { CATEGORIES } from '@/config/categories';
import type { TrackId } from '@/config/tracks';
import { examObservations, inScope } from '@/domain/analytics/observations';
import { summarize } from '@/domain/analytics/summary';
import { useExams } from '@/features/exams/ExamsProvider';
import { Percent } from './parts';

/** Three independent summaries side by side. They are never added together. */
export function CategoryCards({ track }: { track: TrackId }) {
  const { status, exams } = useExams();
  if (status !== 'ready') return null;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {CATEGORIES.map((c) => {
        const s = summarize(examObservations(inScope(exams, { track, category: c.id, type: '', source: '' })));
        return (
          <Card key={c.id} className="space-y-1 p-4">
            <h2 className="font-semibold">{c.label}</h2>
            {s.count === 0 ? <p className="text-sm text-muted-foreground">No exams yet</p> : (
              <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                <div><dt className="text-xs text-muted-foreground">Exams</dt><dd className="font-semibold tabular-nums">{s.count}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Avg score</dt><dd className="font-semibold"><Percent value={s.averageScore} /></dd></div>
                <div><dt className="text-xs text-muted-foreground">Accuracy</dt><dd className="font-semibold"><Percent value={s.accuracy} /></dd></div>
              </dl>
            )}
            <Link to={`/analytics?track=${track}&category=${c.id}`} className="text-sm font-medium text-primary underline">
              Open {c.label} analytics
            </Link>
          </Card>
        );
      })}
    </div>
  );
}
