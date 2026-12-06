import { Download, Pencil, Printer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CATEGORIES } from '@/config/categories';
import { examPath } from '@/config/navigation';
import { TRACKS } from '@/config/tracks';
import { formatNumber } from '@/domain/calculations/exam';
import { examExport, safeFileName } from '@/domain/examExport';
import { localDate } from '@/domain/examForm';
import { toRow } from '@/domain/examHistory';
import { examMetrics, timeAnalysis } from '@/domain/examReport';
import type { Exam } from '@/domain/models/exam';
import { RESULT_LABELS } from '@/features/exams/DetailsStep';
import { useExamDraft } from '@/features/exams/ExamDraftProvider';
import { useExams } from '@/features/exams/ExamsProvider';
import { figureItems } from '@/features/exams/figureItems';
import { Figures } from '@/features/exams/fields';
import { Facts, Section, SubjectTable, TopicTables } from '@/features/exams/ReportSections';
import { TYPE_LABELS } from '@/features/exams/SetupStep';
import { ConfirmDialog } from '@/features/syllabus/dialogs';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { useToast } from '@/features/toast/ToastProvider';
import { downloadJson } from '@/lib/download';
import { writeErrorMessage } from '@/lib/errors';

export function ReportPage() {
  const { id = '' } = useParams();
  const from: unknown = useLocation().state?.from;
  const back = `/exams${typeof from === 'string' && from.startsWith('?') ? from : ''}`;
  const navigate = useNavigate();
  const toast = useToast();
  const { repository, status, exams, unreadable, retry } = useExams();
  const syllabus = useSyllabus();
  const [draft, setDraft] = useExamDraft(id);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const exam = exams.find((e) => e.id === id);
  const backLink = <Link to={back} className="text-sm font-medium text-primary underline print:hidden">← Back to history</Link>;

  if (status === 'error') return <><LoadError message="The exam could not be loaded." onRetry={retry} />{backLink}</>;
  if (status === 'loading') return <Loading label="Loading the exam…" />;
  if (!exam) {
    if (deleting) return <Loading label="Deleting…" />;
    return (
      <>
        <PageHeader title="Exam not found" description={unreadable.includes(id)
          ? 'This record exists but failed validation, so it is not shown.' : 'It may have been deleted.'} />
        {backLink}
      </>
    );
  }

  async function remove(target: Exam) {
    setDeleting(true);
    try {
      await repository.remove(target.id);
      setDraft(null);
      toast(`Deleted "${target.name}".`);
      navigate(back, { replace: true });
    } catch (error) {
      setDeleting(false);
      toast(writeErrorMessage(error), 'error');
    }
  }

  const topicName = (topicId: string) =>
    exam.subjects.flatMap((s) => s.topics).find((t) => t.topicId === topicId)?.topicName
    ?? syllabus.topics.find((t) => t.id === topicId)?.name
    ?? (syllabus.status === 'ready' ? 'Deleted topic' : '…');

  return (
    <>
      {backLink}
      <PageHeader title={exam.name} description={[
        exam.date, TRACKS.find((t) => t.id === exam.trackId)!.label,
        CATEGORIES.find((c) => c.id === exam.category)!.label, exam.source,
      ].filter(Boolean).join(' · ')} />

      <div className="flex flex-wrap gap-2 print:hidden">
        <Link to={`${examPath(exam.id)}/edit`}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          <Pencil className="size-4" aria-hidden /> {draft ? 'Continue editing' : 'Edit'}
        </Link>
        <Button variant="outline" onClick={() => downloadJson(
          `${exam.date}_${safeFileName(exam.name)}.json`, examExport([exam], new Date()))}>
          <Download aria-hidden /> Export JSON
        </Button>
        <Button variant="outline" onClick={() => window.print()}><Printer aria-hidden /> Print or save as PDF</Button>
        <Button variant="ghost" className="text-danger" onClick={() => setConfirming(true)}>
          <Trash2 aria-hidden /> Delete
        </Button>
      </div>
      {draft && <Alert className="print:hidden">You have unsaved changes to this exam. This report shows the saved version.</Alert>}

      <ReportBody exam={exam} topicName={topicName} />

      {confirming && (
        <ConfirmDialog title="Delete this exam permanently?" confirmLabel="Delete"
          onClose={() => setConfirming(false)} onConfirm={() => remove(exam)}>
          “{exam.name}” of {exam.date} will be removed and cannot be recovered. Export it first if you want a copy.
        </ConfirmDialog>
      )}
    </>
  );
}

function ReportBody({ exam, topicName }: { exam: Exam; topicName: (id: string) => string }) {
  const { totals } = toRow(exam);
  const metrics = examMetrics(exam);
  const time = timeAnalysis(exam);
  const number = (value: number | null | undefined, suffix = '') => formatNumber(value ?? null, suffix);
  const share = (count: number) => formatNumber((count / totals.questions) * 100, '%');

  return (
    <>
      <Section title="Overall performance">
        <Figures items={figureItems(exam.type, totals, exam.totalMarks)} />
        {(metrics.unassignedMarks > 0 || metrics.unassignedQuestions > 0) && (
          <Alert>
            Not assigned to any subject: {number(metrics.unassignedMarks)} marks
            {metrics.unassignedQuestions > 0 && `, ${metrics.unassignedQuestions} questions`}. The score % is measured against the full paper.
          </Alert>
        )}
        {exam.type !== 'subjective' && (
          <>
            {totals.questions > 0 && (
              <p className="text-sm text-muted-foreground">
                Of {totals.questions} questions: {share(totals.correct)} correct, {share(totals.wrong)} wrong, {share(totals.skipped)} skipped.
              </p>
            )}
            <Facts items={[
              ['Attempted', number(metrics.attempted)], ['Attempt rate', number(metrics.attemptRate, '%')],
              ['Marks from correct', number(metrics.marksFromCorrect)],
            ]} />
          </>
        )}
      </Section>

      <Section title="Exam information">
        <Facts items={[
          ['Type', TYPE_LABELS[exam.type]],
          ['Total marks', number(exam.totalMarks)],
          ['Total questions', number(exam.totalQuestions)],
          ['Marks per question', number(exam.scoring?.marksPerQuestion)],
          ['Negative per wrong', number(exam.scoring?.negativePerWrong)],
          ['Position', exam.rank ?? '—'],
          ['Result', RESULT_LABELS[exam.result]],
          ['Recorded on', localDate(new Date(exam.createdAt))],
          ['Last edited', exam.updatedAt > exam.createdAt ? localDate(new Date(exam.updatedAt)) : 'Never'],
        ]} />
        {exam.remark && <p className="text-sm break-words whitespace-pre-wrap">{exam.remark}</p>}
      </Section>

      <Section title="Subjects"><SubjectTable exam={exam} /></Section>

      {exam.topicIds.length > 0 && (
        <Section title="Topics"><TopicTables exam={exam} topicName={topicName} /></Section>
      )}

      <Section title="Time">
        {time.allowed === null && time.taken === null ? (
          <p className="text-sm text-muted-foreground">No duration or time taken was recorded.</p>
        ) : (
          <Facts items={[
            ['Allowed', number(time.allowed, ' min')],
            ['Taken', number(time.taken, ' min')],
            [time.left !== null && time.left < 0 ? 'Over time' : 'Time left', number(time.left === null ? null : Math.abs(time.left), ' min')],
            ['Per question', number(time.secondsPerQuestion, ' s')],
            ['Per attempted question', number(time.secondsPerAttempt, ' s')],
          ]} />
        )}
      </Section>
    </>
  );
}
