import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { accuracy, formatNumber, partTotals, scorePercentage, sumTotals, type Totals } from '@/domain/calculations/exam';
import { topicRows } from '@/domain/examReport';
import type { Exam } from '@/domain/models/exam';

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="space-y-3 p-4 sm:p-5 print:break-inside-avoid print:shadow-none" role="region" aria-label={title}>
      <h2 className="font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

export function Facts({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-medium break-words tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: { key: string; cells: ReactNode[] }[] }) {
  return (
    <div className="overflow-x-auto print:overflow-visible">
      <table className="w-full text-left text-sm print:text-[9px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-border text-muted-foreground">
          <tr>{head.map((h) => <th key={h} scope="col" className="py-2 pr-4 font-medium whitespace-nowrap print:pr-1">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-border align-top last:border-0">
              {row.cells.map((cell, i) => i === 0
                ? <th key={head[i]} scope="row" className="py-2 pr-4 font-medium print:pr-1">{cell}</th>
                : <td key={head[i]} className="py-2 pr-4 whitespace-nowrap tabular-nums print:pr-1">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function figureColumns(exam: Exam) {
  const questions = exam.type === 'subjective' ? [] : ['Questions', 'Correct', 'Wrong', 'Skipped', 'Negative', 'Accuracy'];
  const cells = (t: Totals | null): string[] => {
    if (!t) return [...questions, 'Obtained', 'Score %'].map(() => '—');
    const count = (n: number) => (t.questions > 0 ? formatNumber(n) : '—');
    return [
      ...(questions.length ? [count(t.questions), count(t.correct), count(t.wrong), count(t.skipped), count(t.negative),
        formatNumber(accuracy(t.correct, t.wrong), '%')] : []),
      `${formatNumber(t.obtained)} / ${formatNumber(t.marks)}`,
      formatNumber(scorePercentage(t.obtained, t.marks), '%'),
    ];
  };
  return { head: [...questions, 'Obtained', 'Score %'], cells };
}

export function SubjectTable({ exam }: { exam: Exam }) {
  const { head, cells } = figureColumns(exam);
  const rows = exam.subjects.map((s) => ({ subject: s, totals: partTotals(s.mcq, s.written, exam.scoring) }));
  const timed = exam.subjects.some((s) => s.timeTakenMin !== undefined);
  const time = (min: number | undefined, questions: number) => {
    if (min === undefined) return '—';
    return `${formatNumber(min)} min${questions > 0 ? ` (${formatNumber((min * 60) / questions)} s/question)` : ''}`;
  };
  const body = rows.map(({ subject, totals }) => ({
    key: subject.subjectId,
    cells: [
      <>
        {subject.subjectName}
        {subject.remark && <div className="text-xs font-normal text-muted-foreground">{subject.remark}</div>}
      </>,
      ...cells(totals),
      ...(timed ? [time(subject.timeTakenMin, totals.questions)] : []),
    ] as ReactNode[],
  }));
  if (rows.length > 1) {
    body.push({ key: 'total', cells: ['All subjects', ...cells(sumTotals(rows.map((r) => r.totals))), ...(timed ? [''] : [])] });
  }
  return <Table caption="Subject results" head={['Subject', ...head, ...(timed ? ['Time'] : [])]} rows={body} />;
}

export function TopicTables({ exam, topicName }: { exam: Exam; topicName: (id: string) => string }) {
  const { head, cells } = figureColumns(exam);
  return (
    <>
      {exam.subjects.filter((s) => s.topicIds.length > 0).map((subject) => (
        <div key={subject.subjectId}>
          <h3 className="text-sm font-semibold">{subject.subjectName}</h3>
          <Table caption={`Topics of ${subject.subjectName}`} head={['Topic', ...head]}
            rows={topicRows(subject, exam.scoring, topicName).map((row) => ({
              key: row.label,
              cells: [
                <>{row.label}{row.note && <div className="text-xs font-normal text-muted-foreground">{row.note}</div>}</>,
                ...cells(row.totals),
              ],
            }))} />
        </div>
      ))}
    </>
  );
}
