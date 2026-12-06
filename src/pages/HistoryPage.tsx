import { Download, History } from 'lucide-react';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getPage, NEW_EXAM_PATH } from '@/config/navigation';
import { examExport } from '@/domain/examExport';
import { localDate } from '@/domain/examForm';
import {
  EMPTY_QUERY, filterOptions, filterRows, hasFilters, PAGE_SIZE, paginate, readQuery, sortRows, toRow,
  writeQuery, type ExamRow, type HistoryQuery,
} from '@/domain/examHistory';
import { useExams } from '@/features/exams/ExamsProvider';
import { HistoryFilters } from '@/features/exams/HistoryFilters';
import { HistoryList } from '@/features/exams/HistoryList';
import { downloadJson } from '@/lib/download';

export function HistoryPage() {
  const { label, description } = getPage('exams');
  const [params, setParams] = useSearchParams();
  const query = readQuery(params);
  const { status, exams, unreadable, retry } = useExams();
  const rows = useMemo(() => exams.map(toRow), [exams]);

  /** Any change except paging returns to the first page. */
  const update = (change: Partial<HistoryQuery>) =>
    setParams(writeQuery({ ...query, page: 1, ...change }), { replace: true });

  const header = <PageHeader title={label} description={description} />;
  if (status === 'error') return <>{header}<LoadError message="Your exams could not be loaded." onRetry={retry} /></>;
  if (status === 'loading') return <>{header}<Loading label="Loading your exams from the server…" /></>;

  const matching = sortRows(filterRows(rows, query), query.sort, query.dir);
  const page = paginate(matching, query.page);
  const filtered = hasFilters(query);
  const exportRows = (list: ExamRow[], name: string) =>
    downloadJson(`${name}-${localDate(new Date())}.json`, examExport(list.map((r) => r.exam), new Date()));

  return (
    <>
      {header}
      {unreadable.length > 0 && (
        <Alert tone="error">
          {unreadable.length} stored exam(s) failed validation and are not shown or exported. Document ID(s): {unreadable.join(', ')}
        </Alert>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={<History aria-hidden />} title="No exams recorded yet">
          <Link to={NEW_EXAM_PATH} className="font-medium text-primary underline">Record your first exam</Link>.
        </EmptyState>
      ) : (
        <>
          <HistoryFilters query={query} options={filterOptions(exams, query.track)} onChange={update}
            onClear={() => update({ ...EMPTY_QUERY, sort: query.sort, dir: query.dir })} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-muted-foreground">
              {matching.length === 0 ? 'No matches' : `Showing ${(page.page - 1) * PAGE_SIZE + 1}–${(page.page - 1) * PAGE_SIZE + page.items.length} of ${matching.length}`}
              {filtered && ` (filtered from ${rows.length})`}
            </p>
            <div className="flex flex-wrap gap-2">
              {filtered && matching.length > 0 && (
                <Button variant="outline" onClick={() => exportRows(matching, 'exams-filtered')}>
                  <Download aria-hidden /> Export these {matching.length}
                </Button>
              )}
              <Button variant="outline" onClick={() => exportRows(rows, 'exams-all')}>
                <Download aria-hidden /> Export all (JSON)
              </Button>
            </div>
          </div>

          {matching.length === 0 ? (
            <Card className="text-center text-sm text-muted-foreground">No exams match these filters.</Card>
          ) : (
            <HistoryList rows={page.items} query={query} onChange={update}
              from={params.toString() ? `?${params.toString()}` : ''} />
          )}

          {page.pages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-3">
              <Button variant="outline" disabled={page.page === 1} onClick={() => update({ page: page.page - 1 })}>Previous</Button>
              <span className="text-sm">Page {page.page} of {page.pages}</span>
              <Button variant="outline" disabled={page.page === page.pages} onClick={() => update({ page: page.page + 1 })}>Next</Button>
            </nav>
          )}
          <p className="text-xs text-muted-foreground">
            Exports hold exam records only, not subjects or defaults. Full backup and restore arrive in Phase 11.
          </p>
        </>
      )}
    </>
  );
}
