import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { CATEGORIES } from '@/config/categories';
import { formatNumber } from '@/domain/calculations/exam';
import {
  answerDistribution, type CategoryBar, type CountBar, type MonthPoint, type PerformancePoint,
  type SubjectBar, type TopicBar,
} from '@/domain/analytics/charts';
import type { Totals } from '@/domain/calculations/exam';
import { ChartCard, NotEnough } from './ChartCard';

// Colours come from the theme, so charts follow light and dark mode.
const C = {
  primary: 'var(--primary)', success: 'var(--success)', danger: 'var(--danger)', warning: 'var(--warning)',
  muted: 'var(--muted-foreground)', grid: 'var(--border)',
};
const TICK = { fill: 'var(--muted-foreground)', fontSize: 12 };
const TOOLTIP = {
  contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--foreground)' },
  labelStyle: { color: 'var(--foreground)', fontWeight: 600 },
};
const pct = (value: unknown) => formatNumber(typeof value === 'number' ? value : null, '%');
const count = (value: unknown) => (typeof value === 'number' ? String(value) : '—');
const num = (value: number | null) => formatNumber(value);

/** Scale that always shows 0 and 100, and any score outside them. */
function percentDomain(values: (number | null)[]): [number, number] {
  const real = values.filter((v): v is number => v !== null);
  return [Math.min(0, Math.floor(Math.min(...real, 0) / 10) * 10), Math.max(100, Math.ceil(Math.max(...real, 100) / 10) * 10)];
}

export function PerformanceChart({ points, title = 'Performance over time' }: { points: PerformancePoint[]; title?: string }) {
  const shortDate = (i: unknown) => points[Number(i)]?.date.slice(5) ?? '';
  return (
    <ChartCard title={title} note="Score % and accuracy of each exam, oldest to newest. Exams without questions have no accuracy point."
      table={{ head: ['Exam', 'Date', 'Score %', 'Accuracy %'], rows: points.map((p) => [p.name, p.date, num(p.score), num(p.accuracy)]) }}>
      {points.length < 2 ? <NotEnough>A line needs at least two exams.</NotEnough> : (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={points} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="index" tickFormatter={shortDate} tick={TICK} stroke={C.grid} />
            <YAxis domain={percentDomain(points.flatMap((p) => [p.score, p.accuracy]))} tick={TICK} stroke={C.grid} unit="%" width={48} />
            <ReferenceLine y={60} stroke={C.warning} strokeDasharray="2 4" />
            <ReferenceLine y={80} stroke={C.success} strokeDasharray="2 4" />
            <Tooltip {...TOOLTIP} formatter={pct}
              labelFormatter={(i) => `${points[Number(i)]?.name ?? ''} (${points[Number(i)]?.date ?? ''})`} />
            <Legend />
            <Line type="monotone" dataKey="score" name="Score %" stroke={C.primary} strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
            <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke={C.muted} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

export function SubjectBarChart({ items }: { items: SubjectBar[] }) {
  return (
    <ChartCard title="Subject comparison" note="Accuracy is correct ÷ attempted. Score is marks won ÷ marks available."
      table={{ head: ['Subject', 'Exams', 'Accuracy %', 'Score %'], rows: items.map((s) => [s.name, s.exams, num(s.accuracy), num(s.score)]) }}>
      {items.length === 0 ? <NotEnough>No subject results in this view.</NotEnough> : (
        <ResponsiveContainer width="100%" height={Math.max(220, items.length * 56 + 60)}>
          <BarChart data={items} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" horizontal={false} />
            <XAxis type="number" domain={percentDomain(items.flatMap((s) => [s.accuracy, s.score]))} tick={TICK} stroke={C.grid} unit="%" />
            <YAxis type="category" dataKey="name" tick={TICK} stroke={C.grid} width={130} />
            <Tooltip {...TOOLTIP} formatter={pct} />
            <Legend />
            <Bar dataKey="accuracy" name="Accuracy %" fill={C.primary} radius={[0, 3, 3, 0]} />
            <Bar dataKey="score" name="Score %" fill={C.muted} radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

export function StackedCountsChart({ items }: { items: CountBar[] }) {
  return (
    <ChartCard title="Correct, wrong and skipped" note="Question counts per subject."
      table={{ head: ['Subject', 'Correct', 'Wrong', 'Skipped'], rows: items.map((s) => [s.name, s.correct, s.wrong, s.skipped]) }}>
      {items.length === 0 ? <NotEnough>No question counts in this view.</NotEnough> : (
        <ResponsiveContainer width="100%" height={Math.max(220, items.length * 56 + 60)}>
          <BarChart data={items} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" horizontal={false} />
            <XAxis type="number" tick={TICK} stroke={C.grid} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={TICK} stroke={C.grid} width={130} />
            <Tooltip {...TOOLTIP} formatter={count} />
            <Legend />
            <Bar dataKey="correct" name="Correct" stackId="q" fill={C.success} />
            <Bar dataKey="wrong" name="Wrong" stackId="q" fill={C.danger} />
            <Bar dataKey="skipped" name="Skipped" stackId="q" fill={C.muted} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

const SLICE_COLOR = { correct: C.success, wrong: C.danger, skipped: C.muted } as const;

export function AnswerDonut({ totals }: { totals: Totals }) {
  const slices = answerDistribution(totals);
  const data = (slices ?? []).map((s) => ({ ...s, name: `${s.label}: ${s.value} (${formatNumber(s.share, '%')})`, fill: SLICE_COLOR[s.key] }));
  return (
    <ChartCard title="Answer distribution" note={slices ? `Share of all ${totals.questions} questions.` : undefined}
      table={{ head: ['Answer', 'Questions', 'Share %'], rows: (slices ?? []).map((s) => [s.label, s.value, num(s.share)]) }}>
      {!slices ? <NotEnough>No question counts in this view.</NotEnough> : (
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={data.length > 1 ? 2 : 0} stroke="var(--card)" />
            <Tooltip {...TOOLTIP} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

export function TopicChart({ items, basis }: { items: TopicBar[]; basis: 'accuracy' | 'score' }) {
  const label = basis === 'accuracy' ? 'Accuracy %' : 'Score %';
  const data = items.map((t) => ({ ...t, label: t.subject ? `${t.subject} › ${t.name}` : t.name }));
  return (
    <ChartCard title="Topic performance" note="Only topics with enough attempts are drawn."
      table={{ head: ['Topic', 'Attempts', label], rows: data.map((t) => [t.label, t.attempts, num(t.value)]) }}>
      {items.length === 0 ? <NotEnough>No topic has enough attempts yet.</NotEnough> : (
        <ResponsiveContainer width="100%" height={Math.max(220, items.length * 40 + 60)}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 0, left: 8 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" horizontal={false} />
            <XAxis type="number" domain={percentDomain(items.map((t) => t.value))} tick={TICK} stroke={C.grid} unit="%" />
            <YAxis type="category" dataKey="label" tick={TICK} stroke={C.grid} width={150} />
            <ReferenceLine x={60} stroke={C.warning} strokeDasharray="2 4" />
            <Tooltip {...TOOLTIP} formatter={pct} />
            <Bar dataKey="value" name={label} fill={C.primary} radius={[0, 3, 3, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

const categoryLabel = (id: CategoryBar['category']) => CATEGORIES.find((c) => c.id === id)!.label;

export function CategoryChart({ items }: { items: CategoryBar[] }) {
  const data = items.map((c) => ({ ...c, label: `${categoryLabel(c.category)} (${c.exams} exam${c.exams === 1 ? '' : 's'})` }));
  return (
    <ChartCard title="Category comparison" note="Each category is measured on its own. Average score is the mean of each exam's score %."
      table={{ head: ['Category', 'Exams', 'Average score %', 'Accuracy %'], rows: data.map((c) => [categoryLabel(c.category), c.exams, num(c.averageScore), num(c.accuracy)]) }}>
      {items.every((c) => c.exams === 0) ? <NotEnough>No exams in these dates.</NotEnough> : (
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="label" tick={TICK} stroke={C.grid} />
            <YAxis domain={percentDomain(items.flatMap((c) => [c.averageScore, c.accuracy]))} tick={TICK} stroke={C.grid} unit="%" width={48} />
            <Tooltip {...TOOLTIP} formatter={pct} />
            <Legend />
            <Bar dataKey="averageScore" name="Average score %" fill={C.primary} radius={[3, 3, 0, 0]} />
            <Bar dataKey="accuracy" name="Accuracy %" fill={C.muted} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (m: string) => `${MONTHS[Number(m.slice(5)) - 1]} ${m.slice(0, 4)}`;

export function MonthlyChart({ months }: { months: MonthPoint[] }) {
  const data = months.map((m) => ({ ...m, label: monthName(m.month) }));
  return (
    <ChartCard title="Monthly trend" note="Each month is its own total: marks won ÷ marks available, and correct ÷ attempted. Months without exams are gaps, not zeros."
      table={{ head: ['Month', 'Exams', 'Score %', 'Accuracy %'], rows: data.map((m) => [m.label, m.exams, num(m.score), num(m.accuracy)]) }}>
      {months.filter((m) => m.exams > 0).length < 2 ? <NotEnough>A monthly trend needs exams in at least two months.</NotEnough> : (
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={C.grid} strokeDasharray="3 4" vertical={false} />
            <XAxis dataKey="label" tick={TICK} stroke={C.grid} />
            <YAxis domain={percentDomain(months.flatMap((m) => [m.score, m.accuracy]))} tick={TICK} stroke={C.grid} unit="%" width={48} />
            <Tooltip {...TOOLTIP} formatter={pct} />
            <Legend />
            <Line type="monotone" dataKey="score" name="Score %" stroke={C.primary} strokeWidth={2} dot={{ r: 4 }} connectNulls={false} />
            <Line type="monotone" dataKey="accuracy" name="Accuracy %" stroke={C.muted} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 4 }} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  );
}
