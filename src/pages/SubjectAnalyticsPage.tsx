import { Link, useParams } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Card } from '@/components/ui/card';
import { ANALYTICS } from '@/config/analytics';
import { CATEGORIES } from '@/config/categories';
import { subjectGroups, inScope } from '@/domain/analytics/observations';
import { mostWrong, summarize } from '@/domain/analytics/summary';
import { formatNumber } from '@/domain/calculations/exam';
import { AnalyticsFilters } from '@/features/analytics/AnalyticsFilters';
import { RankingTiles } from '@/features/analytics/AnalyticsView';
import { PerformanceChart } from '@/features/analytics/charts';
import { performanceSeries } from '@/domain/analytics/charts';
import { ChangeNote, Evidence, Percent, Section, Tile } from '@/features/analytics/parts';
import { useAnalytics } from '@/features/analytics/useAnalytics';
import { BarChart3 } from 'lucide-react';

export function SubjectAnalyticsPage() {
  const { id = '' } = useParams();
  const a = useAnalytics();
  const { query, data } = a;
  if (a.status === 'error') return <LoadError message="Your exams could not be loaded." onRetry={a.retry} />;
  if (a.status === 'loading') return <Loading label="Loading your exams from the server…" />;

  const scoped = inScope(a.scopedAll, query);
  const group = subjectGroups(scoped).find((g) => g.id === id);
  const stat = data.subjects.find((s) => s.group.id === id);
  const name = group?.name ?? subjectGroups(a.scopedAll).find((g) => g.id === id)?.name ?? 'Subject';
  const category = CATEGORIES.find((c) => c.id === query.category)!.label;

  // The same subject in each category, so differences between categories are visible.
  const byCategory = CATEGORIES.map((c) => {
    const g = subjectGroups(inScope(a.scopedAll, { ...query, category: c.id })).find((x) => x.id === id);
    return { c, summary: summarize(g ? g.observations.filter((o) => (!query.from || o.date >= query.from) && (!query.to || o.date <= query.to)) : []) };
  });
  const topics = data.topics.filter((t) => (t.group as { subjectId?: string }).subjectId === id);
  const inRangeObs = (stat?.group.observations ?? []).filter((o) => (!query.from || o.date >= query.from) && (!query.to || o.date <= query.to));
  const wrong = mostWrong(topics, 3);

  return (
    <>
      <PageHeader title={name} description={`${query.track.toUpperCase()} · ${category}. Switch category to compare how this subject performs in each.`} />
      <Link to={`/analytics?track=${query.track}&category=${query.category}`} className="text-sm font-medium text-primary underline">← All subjects</Link>
      <AnalyticsFilters query={query} sources={[]} showDetail={false} onChange={a.update} />
      {!stat ? (
        <EmptyState icon={<BarChart3 aria-hidden />} title={`No ${category} results for ${name}`}>Try another category or a wider date range.</EmptyState>
      ) : (
        <>
          <Section title="Overview">
            <Evidence summary={stat.summary} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="Exams with this subject" value={stat.summary.count} />
              <Tile label="Average marks" value={formatNumber(stat.summary.averageObtained)}
                hint={stat.summary.unequalTotals ? 'Papers had different totals' : `of ${formatNumber(stat.summary.averageOutOf)}`} />
              <Tile label="Average score" value={<Percent value={stat.summary.averageScore} />} />
              <Tile label="Accuracy" value={<Percent value={stat.summary.accuracy} />} />
              <Tile label="Correct" value={stat.summary.totals.questions ? stat.summary.totals.correct : '—'} />
              <Tile label="Wrong" value={stat.summary.totals.questions ? stat.summary.totals.wrong : '—'} />
              <Tile label="Skipped" value={stat.summary.totals.questions ? stat.summary.totals.skipped : '—'} />
              <Tile label="Aggregate score" value={<Percent value={stat.summary.aggregateScore} />} />
            </div>
          </Section>
          <Section title="Trend">
            <PerformanceChart title="Subject performance over time" points={performanceSeries(inRangeObs)} />
            <Card className="p-4"><ChangeNote change={stat.change} /></Card>
          </Section>
          <Section title="Topics in this subject" note="Only topic-level results are used. Nothing is inferred from a subject total.">
            {topics.length === 0 ? <p className="text-sm text-muted-foreground">No topic-level data for this subject in this view.</p> : (
              <>
                <RankingTiles stats={topics} minimum={ANALYTICS.topicRanking} noun="topic" />
                <Card className="overflow-x-auto p-0">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-border text-muted-foreground"><tr>
                      {['Topic', 'Attempts', 'Accuracy', 'Correct', 'Wrong', 'Avg marks'].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}
                    </tr></thead>
                    <tbody>{topics.map((t) => (
                      <tr key={t.group.id} className="border-b border-border last:border-0">
                        <th scope="row" className="px-3 py-2 font-medium">{t.group.name}</th>
                        <td className="px-3 py-2 tabular-nums">{t.summary.count}</td>
                        <td className="px-3 py-2"><Percent value={t.summary.accuracy} /></td>
                        <td className="px-3 py-2 tabular-nums">{t.summary.totals.correct}</td>
                        <td className="px-3 py-2 tabular-nums">{t.summary.totals.wrong}</td>
                        <td className="px-3 py-2 tabular-nums">{formatNumber(t.summary.averageObtained)}</td>
                      </tr>))}</tbody>
                  </table>
                </Card>
                {wrong.length > 0 && <p className="text-sm"><strong>Most wrong answers:</strong> {wrong.map((s) => `${s.group.name} (${s.summary.totals.wrong})`).join(', ')}.</p>}
              </>
            )}
          </Section>
        </>
      )}
      <Section title={`${name} by category`} note="Each category is measured on its own and never combined.">
        <div className="grid gap-3 md:grid-cols-3">
          {byCategory.map(({ c, summary }) => (
            <Card key={c.id} className="space-y-1 p-4 text-sm">
              <h3 className="font-semibold">{c.label}</h3>
              {summary.count === 0 ? <p className="text-muted-foreground">No results</p> : (
                <>
                  <div>{summary.count} exams</div>
                  <div>Accuracy <Percent value={summary.accuracy} /></div>
                  <div>Score <Percent value={summary.aggregateScore} /></div>
                </>
              )}
            </Card>
          ))}
        </div>
      </Section>
    </>
  );
}
