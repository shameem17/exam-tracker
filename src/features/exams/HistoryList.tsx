import { Link } from 'react-router';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { CATEGORIES } from '@/config/categories';
import { examPath } from '@/config/navigation';
import { TRACKS } from '@/config/tracks';
import { formatNumber } from '@/domain/calculations/exam';
import { SORT_KEYS, type ExamRow, type HistoryQuery, type SortKey } from '@/domain/examHistory';

const SORT_LABELS: Record<SortKey, string> = {
  date: 'Date', name: 'Exam', score: 'Score', accuracy: 'Accuracy', rank: 'Position',
};
// The first click on a column shows what is usually wanted first.
const FIRST_DIRECTION = { date: 'desc', name: 'asc', score: 'desc', accuracy: 'desc', rank: 'asc' } as const;

const trackLabel = (row: ExamRow) => TRACKS.find((t) => t.id === row.exam.trackId)!.label;
const categoryLabel = (row: ExamRow) => CATEGORIES.find((c) => c.id === row.exam.category)!.label;
const scoreText = (row: ExamRow) =>
  `${formatNumber(row.totals.obtained)} / ${formatNumber(row.exam.totalMarks)} (${formatNumber(row.score, '%')})`;

export function HistoryList({ rows, query, from, onChange }: {
  rows: ExamRow[];
  query: HistoryQuery;
  /** Current filters, so the report can bring you back to them. */
  from: string;
  onChange: (change: Partial<HistoryQuery>) => void;
}) {
  const sortBy = (sort: SortKey) => onChange({
    sort, dir: query.sort === sort ? (query.dir === 'asc' ? 'desc' : 'asc') : FIRST_DIRECTION[sort],
  });
  const heading = (key: SortKey) => (
    <th scope="col" className="px-3 py-2"
      aria-sort={query.sort === key ? (query.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="font-medium hover:text-foreground" onClick={() => sortBy(key)}>
        {SORT_LABELS[key]}{query.sort === key && <span aria-hidden>{query.dir === 'asc' ? ' ↑' : ' ↓'}</span>}
      </button>
    </th>
  );
  const link = (row: ExamRow) => (
    <Link to={examPath(row.exam.id)} state={{ from }} className="font-medium break-words text-primary hover:underline">
      {row.exam.name}
    </Link>
  );

  return (
    <>
      <Card className="hidden overflow-x-auto p-0 md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              {heading('name')}{heading('date')}
              <th scope="col" className="px-3 py-2 font-medium">Track and category</th>
              {heading('score')}{heading('accuracy')}{heading('rank')}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.exam.id} className="border-b border-border align-top last:border-0">
                <td className="max-w-64 px-3 py-2">
                  {link(row)}
                  {row.exam.source && <div className="text-xs text-muted-foreground">{row.exam.source}</div>}
                  {row.exam.remark && <div className="truncate text-xs text-muted-foreground italic" title={row.exam.remark}>{row.exam.remark}</div>}
                </td>
                <td className="px-3 py-2 whitespace-nowrap tabular-nums">{row.exam.date}</td>
                <td className="px-3 py-2">{trackLabel(row)}<div className="text-xs text-muted-foreground">{categoryLabel(row)}</div></td>
                <td className="px-3 py-2 tabular-nums">{scoreText(row)}</td>
                <td className="px-3 py-2 tabular-nums">{formatNumber(row.accuracy, '%')}</td>
                <td className="px-3 py-2 tabular-nums">{row.exam.rank ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="space-y-3 md:hidden">
        <div className="flex gap-2">
          <Select aria-label="Sort by" value={query.sort}
            onChange={(e) => {
              const sort = e.target.value as SortKey;
              onChange({ sort, dir: FIRST_DIRECTION[sort] });
            }}>
            {SORT_KEYS.map((key) => <option key={key} value={key}>Sort by {SORT_LABELS[key].toLowerCase()}</option>)}
          </Select>
          <button type="button" className="shrink-0 rounded-md border border-border bg-card px-3 text-sm"
            onClick={() => sortBy(query.sort)}>
            {query.dir === 'asc' ? '↑ Ascending' : '↓ Descending'}
          </button>
        </div>
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.exam.id}>
              <Card className="space-y-1 p-4 text-sm">
                <div>{link(row)}</div>
                <div className="text-muted-foreground">
                  {[row.exam.date, trackLabel(row), categoryLabel(row), row.exam.source].filter(Boolean).join(' · ')}
                </div>
                <div className="tabular-nums">Score {scoreText(row)}</div>
                <div className="tabular-nums">
                  Accuracy {formatNumber(row.accuracy, '%')}{row.exam.rank !== undefined && ` · Position ${row.exam.rank}`}
                </div>
                {row.exam.remark && <div className="line-clamp-2 text-muted-foreground italic">{row.exam.remark}</div>}
              </Card>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
