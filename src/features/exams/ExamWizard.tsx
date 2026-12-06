import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { checkExamForm, isDetailsError, localDate, withDefaults, type ExamForm } from '@/domain/examForm';
import type { ExamData } from '@/domain/models/exam';
import type { ExamDefaults } from '@/domain/models/examDefaults';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { useAuth } from '@/features/auth/AuthContext';
import { ConfirmDialog } from '@/features/syllabus/dialogs';
import { useToast } from '@/features/toast/ToastProvider';
import { writeErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { createExamRepository } from '@/services/firebase/examRepository';
import { DetailsStep } from './DetailsStep';
import { useExamDraft, type ExamDraft } from './ExamDraftProvider';
import { ReviewStep } from './ReviewStep';
import { SetupStep } from './SetupStep';
import { SubjectsStep } from './SubjectsStep';

const STEPS = ['Setup', 'Details', 'Subjects', 'Review'];

export function ExamWizard({ draftKey, subjects, topics, savedDefaults, initialForm, initialStep = 0, editing, newId, save, onSaved }: {
  draftKey: string;
  subjects: Subject[];
  topics: Topic[];
  savedDefaults: Record<string, ExamDefaults>;
  /** The form shown before you change anything. */
  initialForm: () => ExamForm;
  initialStep?: number;
  /** Set when changing a saved exam. */
  editing?: { createdAt: number; updatedAt: number };
  newId: () => string;
  save: (id: string, data: ExamData, draft: ExamDraft) => Promise<void>;
  onSaved: (id: string, data: ExamData) => void;
}) {
  const { services } = useAuth();
  const repository = useMemo(() => createExamRepository(services.db), [services.db]);
  const toast = useToast();
  const [draft, setDraft] = useExamDraft(draftKey);
  const [attempted, setAttempted] = useState<ReadonlySet<number>>(new Set());
  const [confirmedGaps, setConfirmedGaps] = useState('');
  const [sources, setSources] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [discarding, setDiscarding] = useState(false);

  useEffect(() => {
    // Suggestions are a convenience: the form works without them.
    repository.recentSources().then(setSources, () => {});
  }, [repository]);

  const draftOf = (step: number, form: ExamForm): ExamDraft => ({
    id: draft?.id ?? newId(), baseUpdatedAt: draft?.baseUpdatedAt ?? editing?.updatedAt, step, form,
  });

  function goTo(step: number, form: ExamForm) {
    setDraft(draftOf(step, form));
    window.scrollTo(0, 0);
  }

  const today = localDate(new Date());
  const stored = draft?.form ?? initialForm();
  const step = draft?.step ?? initialStep;
  const form = withDefaults(stored, savedDefaults);
  // When editing, the exam's own spelling is not "known", so you can correct its capitals.
  const original = editing ? initialForm().source : '';
  const meta = {
    now: Date.now(), today, createdAt: editing?.createdAt,
    knownSources: sources.filter((s) => !editing || s !== original),
  };
  const check = checkExamForm(form, subjects, topics, meta);
  const detailsValid = !Object.keys(check.errors).some(isDetailsError);
  const gapKey = check.gaps.join('|');
  const ready = check.data && (gapKey === '' || confirmedGaps === gapKey);
  // The review step needs a valid exam; syllabus edits elsewhere can undo that.
  const shownStep = step === 3 && !check.data ? 2 : step;
  const stale = Boolean(editing && draft && draft.baseUpdatedAt !== editing.updatedAt);

  /** `stored` keeps only typed values; defaults are filled in again on every render. */
  const change = (next: Partial<ExamForm>) => setDraft(draftOf(shownStep, { ...stored, ...next }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (shownStep < 3) {
      const blocked = (shownStep === 1 && !detailsValid) || (shownStep === 2 && !check.data);
      if (blocked) return setAttempted(new Set(attempted).add(shownStep));
      return goTo(shownStep + 1, stored);
    }
    if (!ready || !check.data || stale) return;
    const current = draft ?? draftOf(shownStep, stored);
    setBusy(true);
    try {
      await save(current.id, check.data, current);
      reset();
      onSaved(current.id, check.data);
      toast(editing ? 'Changes saved.' : 'Exam saved.');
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
      {stale && !busy && (
        <Alert tone="error">This exam was saved elsewhere after you started editing. Discard your changes to continue.</Alert>
      )}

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
          {shownStep === 0 && <SetupStep form={stored} saved={savedDefaults} onChange={change} />}
          {shownStep === 1 && (
            <DetailsStep form={form} errors={check.errors} attempted={attempted.has(1)} sources={sources}
              onChange={change} />
          )}
          {shownStep === 2 && (
            <SubjectsStep form={form} subjects={subjects} topics={topics} check={check}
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
          <Button key={shownStep < 3 ? 'next' : 'save'} type="submit" disabled={busy || (shownStep === 3 && (!ready || stale))}>
            {shownStep < 3 ? 'Next' : busy ? 'Saving…' : editing ? 'Save changes' : 'Save exam'}
          </Button>
          {draft && <Button variant="ghost" className="ml-auto" disabled={busy} onClick={() => setDiscarding(true)}>{editing ? 'Discard changes' : 'Discard'}</Button>}
        </div>
      </form>

      {discarding && (
        <ConfirmDialog title={editing ? 'Discard your changes?' : 'Discard this exam?'} confirmLabel="Discard"
          onClose={() => setDiscarding(false)} onConfirm={async () => reset()}>
          {editing ? 'The saved exam stays as it was.' : 'Everything you typed for it is cleared. Saved exams are not affected.'}
        </ConfirmDialog>
      )}
    </>
  );
}
