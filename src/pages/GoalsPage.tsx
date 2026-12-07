import { Target } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { TrackSwitcher } from '@/components/common/TrackSwitcher';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getPage } from '@/config/navigation';
import { parseTrackId } from '@/config/tracks';
import { goalProgress } from '@/domain/goals';
import { localDate } from '@/domain/examForm';
import type { Goal } from '@/domain/models/goal';
import { useExams } from '@/features/exams/ExamsProvider';
import { GoalCard } from '@/features/goals/GoalCard';
import { GoalForm } from '@/features/goals/GoalForm';
import { useGoals } from '@/features/goals/useGoals';
import { ConfirmDialog } from '@/features/syllabus/dialogs';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { useToast } from '@/features/toast/ToastProvider';
import { writeErrorMessage } from '@/lib/errors';

type Dialog = { kind: 'form'; goal?: Goal } | { kind: 'delete'; goal: Goal } | null;

export function GoalsPage() {
  const { label, description } = getPage('goals');
  const [params, setParams] = useSearchParams();
  const track = parseTrackId(params.get('track'));
  const goalsState = useGoals();
  const examsState = useExams();
  const syllabus = useSyllabus();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [problem, setProblem] = useState('');

  const states = [goalsState.status, examsState.status, syllabus.status];
  if (states.includes('error')) {
    return <LoadError message="Your goals could not be loaded." onRetry={() => { goalsState.retry(); examsState.retry(); syllabus.retry(); }} />;
  }
  if (states.includes('loading')) return <Loading label="Loading your goals…" />;

  const today = localDate(new Date());
  const goals = goalsState.goals.filter((g) => g.trackId === track);
  const nameOf = (goal: Goal) => ({
    subject: syllabus.subjects.find((s) => s.id === goal.subjectId)?.name ?? 'a deleted subject',
    topic: syllabus.topics.find((t) => t.id === goal.topicId)?.name ?? 'a deleted topic',
  });
  const { repository } = goalsState;

  async function toggle(goal: Goal) {
    setProblem('');
    try {
      const { id, ...data } = goal;
      await repository.save(id, { ...data, active: !goal.active, updatedAt: Date.now() });
    } catch (caught) { setProblem(writeErrorMessage(caught)); }
  }

  return (
    <>
      <PageHeader title={label} description={description} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TrackSwitcher value={track} onChange={(next) => setParams(next === 'bcs' ? {} : { track: next }, { replace: true })} />
        <Button onClick={() => setDialog({ kind: 'form' })}>New goal</Button>
      </div>
      <p className="text-sm text-muted-foreground">
        Goals repeat every week or month and are measured from your recorded exams, for {track.toUpperCase()} and one exam category each. Weeks start on Saturday.
      </p>
      {goalsState.unreadable > 0 && <Alert tone="error">{goalsState.unreadable} stored goal(s) failed validation and are not shown.</Alert>}
      {problem && <Alert tone="error">{problem}</Alert>}

      {goals.length === 0 ? (
        <EmptyState icon={<Target aria-hidden />} title={`No ${track.toUpperCase()} goals yet`}>
          Add a weekly or monthly target, such as 5 daily exams a week or 75% accuracy in one subject.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {goals.map((goal) => (
            <li key={goal.id}>
              <GoalCard goal={goal} names={nameOf(goal)} progress={goalProgress(goal, examsState.exams, today)}
                onEdit={() => setDialog({ kind: 'form', goal })} onToggle={() => void toggle(goal)}
                onDelete={() => setDialog({ kind: 'delete', goal })} />
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === 'form' && (
        <GoalForm track={track} existing={dialog.goal} subjects={syllabus.subjects} topics={syllabus.topics}
          onClose={() => setDialog(null)}
          onSave={async (data) => {
            await repository.save(dialog.goal?.id ?? repository.newId(), data);
            toast(dialog.goal ? 'Goal updated.' : 'Goal added.');
          }} />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog title="Delete this goal?" confirmLabel="Delete goal" onClose={() => setDialog(null)}
          onConfirm={async () => {
            try { await repository.remove(dialog.goal.id); toast('Goal deleted.'); }
            catch (caught) { toast(writeErrorMessage(caught), 'error'); }
          }}>
          Your exams are not affected. Only the target is removed.
        </ConfirmDialog>
      )}
    </>
  );
}
