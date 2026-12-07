import { Link } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError, Loading } from '@/components/common/LoadState';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { ANALYTICS } from '@/config/analytics';
import { CATEGORIES } from '@/config/categories';
import { NEW_EXAM_PATH, SUBJECT_ANALYTICS } from '@/config/navigation';
import type { TrackId } from '@/config/tracks';
import { needsAttention } from '@/domain/analytics/insights';
import { subjectAnalyticsPath, writeAnalyticsQuery } from '@/domain/analytics/query';
import { basisValue, mostWrong, ranking, scoreOf, type Stat } from '@/domain/analytics/summary';
import { formatNumber } from '@/domain/calculations/exam';
import { AnalyticsFilters } from './AnalyticsFilters';
import { localDate } from '@/domain/examForm';
import { stackedCounts, subjectBars, topicBars } from '@/domain/analytics/charts';
import { Heatmap } from './Heatmap';
import {
  AnswerDonut, CategoryChart, MonthlyChart, PerformanceChart, StackedCountsChart, SubjectBarChart, TopicChart,
} from './charts';
import { ChangeNote, Evidence, Percent, RecentExams, Section, Tile } from './parts';
import { useAnalytics } from './useAnalytics';
import { BarChart3 } from 'lucide-react';

export type View = 'overview' | 'track' | 'full';

const N = (value: number | null, suffix = '') => formatNumber(value, suffix);

function StatTable({ stats, linkBase, query, firstColumn, empty }: {
  stats: Stat[];
  linkBase?: string;
  query: ReturnType<typeof useAnalytics>['query'];
  firstColumn: string;
  empty: string;
}) {
  if (stats.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <Card className="overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border text-muted-foreground">
          <tr>
            {[firstColumn, 'Exams', 'Accuracy', 'Score', 'Correct', 'Wrong', 'Skipped', 'Trend'].map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {stats.map(({ group, summary, change }) => (
            <tr key={group.id} className="border-b border-border last:border-0">
              <th scope="row" className="px-3 py-2 font-medium">
                {linkBase
                  ? <Link className="text-primary hover:underline" to={subjectAnalyticsPath(linkBase, group.id, query)}>{group.name}</Link>
                  : group.name}
              </th>
              <td className="px-3 py-2 tabular-nums">{summary.count}</td>
              <td className="px-3 py-2"><Percent value={summary.accuracy} /></td>
              <td className="px-3 py-2"><Percent value={summary.aggregateScore} /></td>
              <td className="px-3 py-2 tabular-nums">{summary.totals.questions ? summary.totals.correct : '—'}</td>
              <td className="px-3 py-2 tabular-nums">{summary.totals.questions ? summary.totals.wrong : '—'}</td>
              <td className="px-3 py-2 tabular-nums">{summary.totals.questions ? summary.totals.skipped : '—'}</td>
              <td className="px-3 py-2 whitespace-nowrap">
                {change.status === 'ok' ? { improving: '↑ Improving', declining: '↓ Declining', steady: '→ Steady' }[change.direction] : 'Too few exams'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function RankingTiles({ stats, minimum, noun }: {
  stats: Stat[];
  minimum: { exams: number; attempted: number };
  noun: string;
}) {
  const { basis, strongest, weakest } = ranking(stats, minimum);
  const tile = (label: string, stat: Stat | null) => (
    <Tile label={label} value={stat ? stat.group.name : '—'}
      hint={stat ? `${basis === 'accuracy' ? 'Accuracy' : 'Score'} ${N(basisValue(stat.summary, basis), '%')} · ${stat.summary.count} exams` : `Needs ${minimum.exams}+ exams${basis === 'accuracy' ? ` and ${minimum.attempted}+ attempted questions` : ''} in at least two ${noun}s that differ`} />
  );
  return <div className="grid gap-3 sm:grid-cols-2">{tile(`Strongest ${noun}`, strongest)}{tile(`Weakest ${noun}`, weakest)}</div>;
}

export function AnalyticsView({ view, fixedTrack }: { view: View; fixedTrack?: TrackId }) {
  const a = useAnalytics(fixedTrack);
  const { query, data, update } = a;
  const category = CATEGORIES.find((c) => c.id === query.category)!.label;

  if (a.status === 'error') return <LoadError message="Your exams could not be loaded." onRetry={a.retry} />;
  if (a.status === 'loading') return <Loading label="Loading your exams from the server…" />;

  const { summary } = data;
  const sources: string[] = [...new Set<string>(a.scopedAll.map((e) => e.source).filter(Boolean))].sort();
  const recent = [...data.exams].reverse().slice(0, ANALYTICS.recentExams).map((e) => ({
    id: e.id, name: e.name, date: e.date,
    score: data.inside.find((o) => o.examId === e.id)?.totals ? scoreOf(data.inside.find((o) => o.examId === e.id)!) : null,
  }));
  const insights = needsAttention(data.subjects);
  const topicRank = ranking(data.topics, ANALYTICS.topicRanking);
  const wrongTopics = mostWrong(data.topics);

  return (
    <>
      {a.unreadable.length > 0 && (
        <Alert tone="error">{a.unreadable.length} stored exam(s) failed validation and are left out of every figure.</Alert>
      )}
      <AnalyticsFilters query={query} fixedTrack={fixedTrack} sources={sources} showDetail={view === 'full'} onChange={update} />

      <p className="text-sm text-muted-foreground">
        Showing <strong>{query.track.toUpperCase()} · {category}</strong> only
        {query.from || query.to ? `, ${query.from || 'start'} to ${query.to || 'today'}` : ', all time'}. Other tracks and categories are never added in.
      </p>

      {summary.count === 0 ? (
        <EmptyState icon={<BarChart3 aria-hidden />} title="No exams in this view">
          {a.scopedAll.length === 0
            ? <>Nothing is recorded for {query.track.toUpperCase()} yet. <Link className="font-medium text-primary underline" to={NEW_EXAM_PATH}>Record an exam</Link>.</>
            : 'Try another category or a wider date range.'}
        </EmptyState>
      ) : (
        <>
          <Section title="Overview">
            <Evidence summary={summary} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="Total exams" value={summary.count} />
              <Tile label="Average exam score" value={<Percent value={summary.averageScore} />} hint="Mean of each exam's score %" />
              <Tile label="Aggregate score" value={<Percent value={summary.aggregateScore} />} hint="All marks won ÷ all marks available" />
              <Tile label="Accuracy" value={<Percent value={summary.accuracy} />} hint="Correct ÷ attempted, all questions" />
              <Tile label="Total questions" value={summary.totals.questions || '—'} />
              <Tile label="Correct" value={summary.totals.questions ? summary.totals.correct : '—'} />
              <Tile label="Wrong" value={summary.totals.questions ? summary.totals.wrong : '—'} />
              <Tile label="Skipped" value={summary.totals.questions ? summary.totals.skipped : '—'} />
              {view === 'full' && (
                <>
                  <Tile label="Negative marks" value={summary.totals.questions ? N(summary.totals.negative) : '—'} />
                  <Tile label="Average marks obtained" value={N(summary.averageObtained)}
                    hint={summary.unequalTotals ? 'Exams have different total marks' : `of ${N(summary.averageOutOf)}`} />
                  <Tile label="Best exam" value={summary.best ? <Percent value={summary.best.score} /> : '—'} hint={summary.best?.observation.name} />
                  <Tile label="Lowest exam" value={summary.worst ? <Percent value={summary.worst.score} /> : '—'}
                    hint={summary.worst ? summary.worst.observation.name : 'Needs two exams'} />
                </>
              )}
            </div>
          </Section>

          <Section title="Strongest and weakest subject">
            <RankingTiles stats={data.subjects} minimum={ANALYTICS.subjectRanking} noun="subject" />
          </Section>

          <Section title="Score trend" note="Improvement or decline is judged on the score of each period.">
            <PerformanceChart points={data.performance} />
            <Card className="p-4"><ChangeNote change={data.change} /></Card>
          </Section>

          {view === 'overview' && (
            <Section title="Answers"><AnswerDonut totals={summary.totals} /></Section>
          )}

          {view !== 'overview' && (
            <Section title="Charts" note="Every chart has the same numbers in a table underneath.">
              <div className="grid gap-4 xl:grid-cols-2">
                <SubjectBarChart items={subjectBars(data.subjects)} />
                <StackedCountsChart items={stackedCounts(data.subjects)} />
                <AnswerDonut totals={summary.totals} />
                <CategoryChart items={data.categories} />
              </div>
              <MonthlyChart months={data.monthly} />
              <Heatmap days={data.days} range={data.range} today={localDate(new Date())} weekStart={ANALYTICS.heatmap.weekStart} />
            </Section>
          )}

          {view !== 'full' && (
            <Section title="Recent exams"><RecentExams rows={recent} /></Section>
          )}

          {view !== 'overview' && (
            <>
              <Section title="Subject performance" note="Open a subject to see its topics and to compare categories.">
                <StatTable stats={data.subjects} linkBase={SUBJECT_ANALYTICS} query={query} firstColumn="Subject"
                  empty="No subject results in this view." />
              </Section>
              <Section title="What needs attention" note="Each statement comes straight from the numbers above, with its evidence.">
                <Link className="text-sm font-medium text-primary underline" to={`/weakness?${new URLSearchParams({ ...writeAnalyticsQuery(query), track: query.track })}`}>Open the full weakness analysis</Link>
                {insights.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Nothing stands out yet. Statements appear once subjects have {ANALYTICS.subjectRanking.exams}+ exams and {ANALYTICS.subjectRanking.attempted}+ attempted questions.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {insights.map((i) => (
                      <li key={i.text} className="rounded-md border border-border bg-card px-3 py-2 text-sm">
                        {i.text}<div className="text-xs text-muted-foreground">{i.evidence}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </>
          )}

          {view === 'full' && (
            <Section title="Topics" note="Only results that can be attributed to a topic are used: a breakdown you entered, or a subject with a single topic.">
              {data.topics.length === 0 ? (
                <p className="text-sm text-muted-foreground">No topic-level data in this view yet.</p>
              ) : (
                <>
                  <RankingTiles stats={data.topics} minimum={ANALYTICS.topicRanking} noun="topic" />
                  {topicRank.qualified.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      Topics are ranked after {ANALYTICS.topicRanking.exams} attempts and {ANALYTICS.topicRanking.attempted} attempted questions each.
                    </p>
                  )}
                  <TopicChart {...topicBars(data.topics)} />
                  <StatTable stats={data.topics} query={query} firstColumn="Topic" empty="" />
                  {wrongTopics.length > 0 && (
                    <p className="text-sm">
                      <strong>Most wrong answers:</strong>{' '}
                      {wrongTopics.map((s) => `${s.group.name} (${s.summary.totals.wrong})`).join(', ')}.
                    </p>
                  )}
                </>
              )}
            </Section>
          )}
        </>
      )}
    </>
  );
}
