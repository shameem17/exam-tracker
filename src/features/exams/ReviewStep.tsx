import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { CATEGORIES } from '@/config/categories';
import { TRACKS } from '@/config/tracks';
import { formatNumber, partTotals, sumTotals } from '@/domain/calculations/exam';
import type { ExamData } from '@/domain/models/exam';
import { RESULT_LABELS } from './DetailsStep';
import { figureItems } from './figureItems';
import { Figures } from './fields';
import { TYPE_LABELS } from './SetupStep';

/** Read-only figures, calculated from the record exactly as it is stored. */
export function ExamSummary({ exam }: { exam: ExamData }) {
  const rows = exam.subjects.map((s) => ({ subject: s, totals: partTotals(s.mcq, s.written, exam.scoring) }));
  const overall = sumTotals(rows.map((r) => r.totals));
  const details = [
    TRACKS.find((t) => t.id === exam.trackId)!.label,
    CATEGORIES.find((c) => c.id === exam.category)!.label,
    TYPE_LABELS[exam.type],
    exam.date,
    exam.source,
    exam.scoring && `${formatNumber(exam.scoring.marksPerQuestion)} per correct, −${formatNumber(exam.scoring.negativePerWrong)} per wrong`,
    exam.durationMin !== undefined && `${exam.durationMin} min allowed`,
    exam.timeTakenMin !== undefined && `${formatNumber(exam.timeTakenMin)} min taken`,
    exam.rank !== undefined && `Rank ${exam.rank}`,
    exam.result !== 'na' && RESULT_LABELS[exam.result],
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="font-semibold break-words">{exam.name}</h2>
          <p className="text-sm text-muted-foreground">{details.join(' · ')}</p>
        </div>
        <Figures items={figureItems(exam.type, overall, exam.totalMarks)} />
        {exam.remark && <p className="text-sm whitespace-pre-wrap break-words">{exam.remark}</p>}
      </Card>
      {rows.map(({ subject, totals }) => (
        <Card key={subject.subjectId} className="space-y-2 p-4">
          <h3 className="text-sm font-semibold">{subject.subjectName}</h3>
          <Figures items={figureItems(exam.type, totals, totals.marks)} />
          {subject.topics.length > 0 && (
            <p className="text-sm text-muted-foreground">Topic breakdown: {subject.topics.map((t) => t.topicName).join(', ')}</p>
          )}
        </Card>
      ))}
    </div>
  );
}

export function ReviewStep({ exam, warnings, gaps, confirmed, onConfirm }: {
  exam: ExamData;
  warnings: string[];
  gaps: string[];
  confirmed: boolean;
  onConfirm: (next: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      <ExamSummary exam={exam} />
      {warnings.map((warning) => <Alert key={warning}>{warning} You can still save.</Alert>)}
      {gaps.length > 0 && (
        <Alert className="space-y-2">
          {gaps.map((gap) => <p key={gap}>{gap}</p>)}
          <p>The unassigned part is not counted as skipped, and the score % is measured against the full exam marks.</p>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={confirmed} onChange={(e) => onConfirm(e.target.checked)} />
            This is correct, save it as it is
          </label>
        </Alert>
      )}
    </div>
  );
}
