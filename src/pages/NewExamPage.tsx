import { Loader2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  checkExamForm, isDetailsError, localDate, newExamForm, withDefaults, type ExamForm,
} from '@/domain/examForm';
import type { ExamData } from '@/domain/models/exam';
import { useAuth } from '@/features/auth/AuthContext';
import { useExamDefaults } from '@/features/defaults/useExamDefaults';
import { DetailsStep } from '@/features/exams/DetailsStep';
import { useExamDraft } from '@/features/exams/ExamDraftProvider';
import { ExamSummary, ReviewStep } from '@/features/exams/ReviewStep';
import { SetupStep } from '@/features/exams/SetupStep';
import { SubjectsStep } from '@/features/exams/SubjectsStep';
import { ConfirmDialog } from '@/features/syllabus/dialogs';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { useToast } from '@/features/toast/ToastProvider';
import { writeErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { createExamRepository } from '@/services/firebase/examRepository';

const STEPS = ['Setup', 'Details', 'Subjects', 'Review'];

export function NewExamPage() {
  const { services } = useAuth();
  const repository = useMemo(() => createExamRepository(services.db), [services.db]);
  const syllabus = useSyllabus();
  const defaults = useExamDefaults();
  const toast = useToast();
  const [draft, setDraft] = useExamDraft();
  const [attempted, setAttempted] = useState<ReadonlySet<number>>(new Set());
  const [confirmedGaps, setConfirmedGaps] = useState('');
  const [sources, setSources] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [savedExam, setSavedExam] = useState<ExamData | null>(null);

  useEffect(() => {
    // Suggestions are a convenience: the form works without them.
    repository.recentSources().then(setSources, () => {});
  }, [repository]);

  const header = <PageHeader title="Record exam" description="Nothing is stored until you press Save on the last step." />;

  if (syllabus.status === 'error' || defaults.status === 'error') {
    return (
      <>
        {header}
        <Alert tone="error">Your subjects or defaults could not be loaded.</Alert>
        <Button onClick={() => { syllabus.retry(); defaults.retry(); }}>Try again</Button>
      </>
    );
  }
  if (syllabus.status === 'loading' || defaults.status === 'loading') {
    return (
      <>
        {header}
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading…
        </p>
      </>
    );
  }

  function goTo(step: number, form: ExamForm) {
    setDraft({ id: draft?.id ?? repository.newId(), step, form });
    window.scrollTo(0, 0);
  }

  if (savedExam) {
    return (
      <>
        <PageHeader title="Exam saved" description="These figures are calculated from what was stored." />
        <ExamSummary exam={savedExam} />
        <Button onClick={() => setSavedExam(null)}>Record another exam</Button>
      </>
    );
  }

  const today = localDate(new Date());
  const stored = draft?.form ?? newExamForm('bcs', 'daily', today);
  const step = draft?.step ?? 0;
  const form = withDefaults(stored, defaults.saved);
  const check = checkExamForm(form, syllabus.subjects, syllabus.topics, { now: Date.now(), today, knownSources: sources });
  const detailsValid = !Object.keys(check.errors).some(isDetailsError);
  const gapKey = check.gaps.join('|');
  const ready = check.data && (gapKey === '' || confirmedGaps === gapKey);
  // The review step needs a valid exam; syllabus edits elsewhere can undo that.
  const shownStep = step === 3 && !check.data ? 2 : step;

  /** `stored` keeps only typed values; defaults are filled in again on every render. */
  const change = (next: Partial<ExamForm>) =>
    setDraft({ id: draft?.id ?? repository.newId(), step: shownStep, form: { ...stored, ...next } });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (shownStep < 3) {
      const blocked = (shownStep === 1 && !detailsValid) || (shownStep === 2 && !check.data);
      if (blocked) return setAttempted(new Set(attempted).add(shownStep));
      return goTo(shownStep + 1, stored);
    }
    if (!ready || !check.data || !draft) return;
    setBusy(true);
    try {
      await repository.create(draft.id, check.data);
      setSavedExam(check.data);
      reset();
      toast('Exam saved.');
      window.scrollTo(0, 0);
    } catch (error) {
      toast(writeErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setDraft(null);
    setAttempted(new Set());
    setConfirmedGaps('');
  }

  return (
    <>
      {header}
      {(syllabus.unreadable > 0 || defaults.unreadable > 0)
        && <Alert tone="error">Some stored records could not be read and are not used here.</Alert>}

      <ol aria-label="Progress" className="flex gap-2 text-sm">
        {STEPS.map((label, index) => (
          <li key={label} aria-current={index === shownStep ? 'step' : undefined}
            className={cn('flex-1 border-t-4 pt-1 text-muted-foreground', index <= shownStep ? 'border-primary' : 'border-border',
              index === shownStep && 'font-semibold text-foreground')}>
            {index + 1}. {label}
          </li>
        ))}
      </ol>

      <form onSubmit={submit} noValidate className="space-y-4">
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          {shownStep === 0 && <SetupStep form={stored} saved={defaults.saved} onChange={change} />}
          {shownStep === 1 && (
            <DetailsStep form={form} errors={check.errors} attempted={attempted.has(1)} sources={sources}
              onChange={change} />
          )}
          {shownStep === 2 && (
            <SubjectsStep form={form} subjects={syllabus.subjects} topics={syllabus.topics} check={check}
              attempted={attempted.has(2)} onChange={change} />
          )}
          {shownStep === 3 && check.data && (
            <ReviewStep exam={check.data} warnings={check.warnings} gaps={check.gaps}
              confirmed={confirmedGaps === gapKey} onConfirm={(yes) => setConfirmedGaps(yes ? gapKey : '')} />
          )}
        </fieldset>

        <div className="flex flex-wrap gap-2">
          {shownStep > 0 && (
            <Button variant="outline" disabled={busy} onClick={() => goTo(shownStep - 1, stored)}>Back</Button>
          )}
          <Button key={shownStep < 3 ? 'next' : 'save'} type="submit" disabled={busy || (shownStep === 3 && !ready)}>
            {shownStep < 3 ? 'Next' : busy ? 'Saving…' : 'Save exam'}
          </Button>
          {draft && <Button variant="ghost" className="ml-auto" disabled={busy} onClick={() => setDiscarding(true)}>Discard</Button>}
        </div>
      </form>

      {discarding && (
        <ConfirmDialog title="Discard this exam?" confirmLabel="Discard"
          onClose={() => setDiscarding(false)} onConfirm={async () => reset()}>
          Everything you typed for it is cleared. Saved exams are not affected.
        </ConfirmDialog>
      )}
    </>
  );
}
