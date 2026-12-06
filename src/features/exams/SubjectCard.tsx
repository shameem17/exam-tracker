import { Card } from '@/components/ui/card';
import {
  emptyDraft, emptyTopicParts, type Errors, type ExamForm, type PartsText, type SubjectDraft,
} from '@/domain/examForm';
import type { Totals } from '@/domain/calculations/exam';
import { LIMITS } from '@/domain/models/exam';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { figureItems } from './figureItems';
import { Choice, Field, Figures } from './fields';

const MCQ_FIELDS = [['total', 'Total questions'], ['correct', 'Correct'], ['wrong', 'Wrong']] as const;
const WRITTEN_FIELDS = [['total', 'Total marks'], ['obtained', 'Obtained marks']] as const;

function PartInputs({ idPrefix, path, form, parts, errors, attempted, totalHint, onChange }: {
  idPrefix: string;
  path: string;
  form: ExamForm;
  parts: PartsText;
  errors: Errors;
  attempted: boolean;
  /** Daily Exam: the exam total used when the subject total is left blank. */
  totalHint?: { mcq: string; written: string };
  onChange: (next: Partial<PartsText>) => void;
}) {
  const shown = (key: string, value: string) => (attempted || value.trim() ? errors[`${path}.${key}`] : undefined);
  const prefix = form.type === 'mixed';
  return (
    <div className="space-y-3">
      {form.type !== 'subjective' && (
        <div className="grid grid-cols-3 items-end gap-2 sm:gap-3">
          {MCQ_FIELDS.map(([key, label]) => (
            <Field key={key} id={`${idPrefix}-mcq-${key}`} label={prefix ? `MCQ: ${label.toLowerCase()}` : label}
              inputMode="numeric" value={parts.mcq[key]} placeholder={key === 'total' ? totalHint?.mcq : undefined}
              error={shown(`mcq.${key}`, parts.mcq[key])}
              onChange={(e) => onChange({ mcq: { ...parts.mcq, [key]: e.target.value } })} />
          ))}
        </div>
      )}
      {form.type !== 'mcq' && (
        <div className="grid grid-cols-2 items-end gap-2 sm:gap-3">
          {WRITTEN_FIELDS.map(([key, label]) => (
            <Field key={key} id={`${idPrefix}-written-${key}`} label={prefix ? `Written: ${label.toLowerCase()}` : label}
              inputMode="decimal" value={parts.written[key]}
              placeholder={key === 'total' ? totalHint?.written : undefined}
              error={shown(`written.${key}`, parts.written[key])}
              onChange={(e) => onChange({ written: { ...parts.written, [key]: e.target.value } })} />
          ))}
        </div>
      )}
    </div>
  );
}

export function SubjectCard({ subject, topics, form, totals, errors, attempted, onChange }: {
  subject: Subject;
  /** Topics of this subject. */
  topics: Topic[];
  form: ExamForm;
  totals?: Totals;
  errors: Errors;
  attempted: boolean;
  onChange: (next: SubjectDraft) => void;
}) {
  const draft = form.drafts[subject.id] ?? emptyDraft();
  const path = `subject.${subject.id}`;
  const id = `s-${subject.id}`;
  const set = (change: Partial<SubjectDraft>) => onChange({ ...draft, ...change });
  // Disabled topics are hidden unless this draft already uses them.
  const usable = topics.filter((t) => t.active || draft.topicIds.includes(t.id));
  const tagged = usable.filter((t) => draft.topicIds.includes(t.id));
  const topicError = errors[`${path}.topics`];

  return (
    <Card className="space-y-3 p-4 sm:p-5" role="group" aria-label={subject.name}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{subject.name}</h3>
        {form.category === 'full' && (
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={draft.excluded} onChange={(e) => set({ excluded: e.target.checked })} />
            Not in this paper
          </label>
        )}
      </div>

      {!(form.category === 'full' && draft.excluded) && (
        <>
          <PartInputs idPrefix={id} path={path} form={form} parts={draft} errors={errors} attempted={attempted}
            totalHint={form.category === 'daily' ? {
              mcq: form.config.totalQuestions,
              // Only a purely subjective paper takes its written total from the exam.
              written: form.type === 'subjective' ? form.config.totalMarks : '',
            } : undefined}
            onChange={set} />
          {totals && <div className="rounded-md bg-muted px-3 py-2"><Figures items={figureItems(form.type, totals, totals.marks)} /></div>}

          <details>
            <summary className="cursor-pointer text-sm font-medium">
              Time, remark and topics (optional){tagged.length > 0 ? ` · ${tagged.length} tagged` : ''}
            </summary>
            <div className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                <Field id={`${id}-time`} label="Time, minutes" inputMode="decimal" value={draft.time}
                  error={errors[`${path}.time`]} onChange={(e) => set({ time: e.target.value })} />
                <Field id={`${id}-remark`} label="Subject remark" maxLength={LIMITS.subjectRemark} value={draft.remark}
                  error={errors[`${path}.remark`]} onChange={(e) => set({ remark: e.target.value })} />
              </div>
              {usable.length === 0 ? (
                <p className="text-sm text-muted-foreground">No topics yet. Add them in Subjects &amp; Topics.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {usable.map((topic) => (
                    <Choice key={topic.id} selected={draft.topicIds.includes(topic.id)}
                      onClick={() => set({
                        topicIds: draft.topicIds.includes(topic.id)
                          ? draft.topicIds.filter((t) => t !== topic.id) : [...draft.topicIds, topic.id],
                      })}>{topic.name}</Choice>
                  ))}
                </div>
              )}
              {tagged.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  {tagged.length === 1
                    ? 'With one topic and no breakdown, the subject result counts for that topic.'
                    : 'Add a breakdown to get topic statistics. Leave a topic blank if you do not know it.'}
                </p>
              )}
              {tagged.map((topic) => {
                const parts = draft.topics[topic.id] ?? emptyTopicParts();
                return (
                  <fieldset key={topic.id} className="space-y-2 rounded-md border border-border p-3">
                    <legend className="px-1 text-sm font-medium">{topic.name}</legend>
                    <PartInputs idPrefix={`${id}-${topic.id}`} path={`${path}.topic.${topic.id}`} form={form}
                      parts={parts} errors={errors} attempted={attempted}
                      onChange={(change) => set({ topics: { ...draft.topics, [topic.id]: { ...parts, ...change } } })} />
                  </fieldset>
                );
              })}
            </div>
          </details>
          {topicError && <p role="alert" className="text-sm text-danger">{topicError}</p>}
        </>
      )}
    </Card>
  );
}
