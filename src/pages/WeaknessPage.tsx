import { TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { ANALYTICS } from '@/config/analytics';
import { CATEGORIES } from '@/config/categories';
import { NEW_EXAM_PATH, SUBJECT_ANALYTICS, getPage } from '@/config/navigation';
import { subjectAnalyticsPath } from '@/domain/analytics/query';
import type { Stat } from '@/domain/analytics/summary';
import { weaknessReport, type WeakItem } from '@/domain/analytics/weakness';
import { localDate } from '@/domain/examForm';
import { AnalyticsFilters } from '@/features/analytics/AnalyticsFilters';
import { Percent, Section } from '@/features/analytics/parts';
import { useAnalytics } from '@/features/analytics/useAnalytics';

function WeakList({ items, basis, linkBase, query }: {
  items: WeakItem[];
  basis: 'accuracy' | 'score';
  linkBase?: string;
  query: ReturnType<typeof useAnalytics>['query'];
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">Nothing is flagged here.</p>;
  return (
    <ul className="space-y-2">
      {items.map(({ stat, value, flags, daysSince, stale }) => {
        const subjectName = (stat.group as { subjectName?: string }).subjectName;
        return (
          <li key={stat.group.id}>
            <Card className="space-y-2 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-semibold">
                  {linkBase
                    ? <Link className="text-primary hover:underline" to={subjectAnalyticsPath(linkBase, stat.group.id, query)}>{stat.group.name}</Link>
                    : stat.group.name}
                  {subjectName && <span className="ml-2 text-sm font-normal text-muted-foreground">in {subjectName}</span>}
                </h3>
                <span className="text-sm">{basis === 'accuracy' ? 'Accuracy' : 'Score'} <Percent value={value} /></span>
              </div>
              <ul className="list-disc space-y-0.5 pl-5 text-sm">
                {flags.map((f) => <li key={f.id}>{f.text}</li>)}
              </ul>
              <p className="text-xs text-muted-foreground">
                {stat.summary.count} exams, {stat.summary.firstDate} to {stat.summary.lastDate}
                {stat.summary.attempted > 0 && `, ${stat.summary.attempted} attempted questions`}
                {stale && daysSince !== null && ` · Last practised ${daysSince} days ago`}
              </p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function Thin({ stats, noun, minimum }: { stats: Stat[]; noun: string; minimum: { exams: number; attempted: number } }) {
  if (stats.length === 0) return null;
  return (
    <details className="rounded-md border border-border bg-card px-3 py-2 text-sm">
      <summary className="cursor-pointer font-medium">{stats.length} {noun}{stats.length === 1 ? '' : 's'} without enough data</summary>
      <p className="mt-2 text-muted-foreground">
        These are not judged either way. A {noun} needs {minimum.exams}+ exams and {minimum.attempted}+ attempted questions (written papers: {minimum.exams}+ exams).
      </p>
      <ul className="mt-2 divide-y divide-border">
        {stats.map((s) => (
          <li key={s.group.id} className="flex justify-between gap-2 py-1">
            <span>{s.group.name}</span>
            <span className="text-muted-foreground">{s.summary.count} exams, {s.summary.attempted} attempted</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function WeaknessPage() {
  const { label, description } = getPage('weakness');
  const a = useAnalytics();
  const { query, data } = a;
  if (a.status === 'error') return <LoadError message="Your exams could not be loaded." onRetry={a.retry} />;
  if (a.status === 'loading') return <Loading label="Loading your exams from the server…" />;

  const category = CATEGORIES.find((c) => c.id === query.category)!.label;
  const today = localDate(new Date());
  const subjects = weaknessReport(data.subjects, ANALYTICS.subjectRanking, data.range, today);
  const topics = weaknessReport(data.topics, ANALYTICS.topicRanking, data.range, today);
  const rules = ANALYTICS.weakness;

  return (
    <>
      <PageHeader title={label} description={description} />
      {a.unreadable.length > 0 && (
        <Alert tone="error">{a.unreadable.length} stored exam(s) failed validation and are left out of every figure.</Alert>
      )}
      <AnalyticsFilters query={query} sources={[]} showDetail={false} onChange={a.update} />
      <p className="text-sm text-muted-foreground">
        Showing <strong>{query.track.toUpperCase()} · {category}</strong> only
        {query.from || query.to ? `, ${query.from || 'start'} to ${query.to || 'today'}` : ', all time'}. Other tracks and categories are never added in.
      </p>

      {data.summary.count === 0 ? (
        <EmptyState icon={<TriangleAlert aria-hidden />} title="No exams in this view">
          {a.scopedAll.length === 0
            ? <>Nothing is recorded for {query.track.toUpperCase()} yet. <Link className="font-medium text-primary underline" to={NEW_EXAM_PATH}>Record an exam</Link>.</>
            : 'Try another category or a wider date range.'}
        </EmptyState>
      ) : (
        <>
          <Section title="Weak subjects" note="Worst first: more reasons rank higher, then lower accuracy.">
            <WeakList items={subjects.weak} basis={subjects.basis} linkBase={SUBJECT_ANALYTICS} query={query} />
            {subjects.weak.length === 0 && subjects.fine.length > 0 && (
              <p className="text-sm text-muted-foreground">{subjects.fine.length} subject{subjects.fine.length === 1 ? ' is' : 's are'} judged and none is flagged.</p>
            )}
            <Thin stats={subjects.insufficient} noun="subject" minimum={ANALYTICS.subjectRanking} />
          </Section>

          <Section title="Weak topics" note="Only topic-level results count. Nothing is guessed from a subject total.">
            {data.topics.length === 0
              ? <p className="text-sm text-muted-foreground">No topic-level results in this view. Record topic breakdowns or tag a single topic on a subject to see topics here.</p>
              : (
                <>
                  <WeakList items={topics.weak} basis={topics.basis} query={query} />
                  <Thin stats={topics.insufficient} noun="topic" minimum={ANALYTICS.topicRanking} />
                </>
              )}
          </Section>

          <Section title="How this is decided">
            <Card className="p-4 text-sm">
              <ul className="list-disc space-y-1 pl-5">
                <li><strong>Low:</strong> accuracy (written papers: score) below {rules.below}%.</li>
                <li><strong>Declining:</strong> the recent exams score at least {ANALYTICS.change.points} points under the ones before.</li>
                <li><strong>Skips:</strong> {rules.highSkip}% or more of questions left blank.</li>
                <li><strong>Inconsistent:</strong> exam scores vary by {rules.spread}+ points (standard deviation).</li>
                <li>Accuracy is total correct ÷ total attempted across exams, not an average of percentages.</li>
                <li>Practice older than {rules.staleDays} days is noted, but does not make something weak.</li>
              </ul>
              <p className="mt-2 text-muted-foreground">These are rules over your recorded numbers. They describe the past and do not predict results. Change the limits in <code>src/config/analytics.ts</code>.</p>
            </Card>
          </Section>
        </>
      )}
    </>
  );
}
