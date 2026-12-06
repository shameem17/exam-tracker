import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { DEFAULT_FIELDS } from '@/domain/examDefaults';
import type { Errors, ExamForm } from '@/domain/examForm';
import { LIMITS, RESULTS, type ExamResult } from '@/domain/models/exam';
import type { DefaultField } from '@/domain/models/examDefaults';
import { Choice, Field } from './fields';

export const RESULT_LABELS: Record<ExamResult, string> = { pass: 'Pass', fail: 'Fail', na: 'Not applicable' };

/** `form` already has defaults filled in; typing a configuration field marks it as yours. */
export function DetailsStep({ form, errors, attempted, sources, onChange }: {
  form: ExamForm;
  errors: Errors;
  attempted: boolean;
  sources: string[];
  onChange: (change: Partial<ExamForm>) => void;
}) {
  const shown = (key: string, value: string) => (attempted || value.trim() ? errors[key] : undefined);
  const usesQuestions = form.type !== 'subjective';
  const fields = DEFAULT_FIELDS.filter((f) =>
    usesQuestions || f.key === 'totalMarks' || f.key === 'durationMin');
  const setConfig = (key: DefaultField, value: string) => onChange({
    config: { ...form.config, [key]: value },
    touched: form.touched.includes(key) ? form.touched : [...form.touched, key],
  });
  const text = (key: 'name' | 'date' | 'source' | 'timeTaken' | 'rank') => ({
    id: `exam-${key}`,
    value: form[key],
    error: shown(key, form[key]),
    onChange: (e: { target: { value: string } }) => onChange({ [key]: e.target.value }),
  });

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <div className="sm:col-span-2"><Field label="Exam name" maxLength={LIMITS.name} {...text('name')} /></div>
        <Field label="Exam date" type="date" {...text('date')} />
        <Field label="Source or platform (optional)" list="exam-sources" maxLength={LIMITS.source} {...text('source')} />
        <datalist id="exam-sources">{sources.map((s) => <option key={s} value={s} />)}</datalist>
      </Card>

      <Card className="space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">Paper and marking</h2>
          <p className="text-sm text-muted-foreground">Filled from your defaults where you have set them. Edit anything.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map((f) => {
            const required = f.key === 'totalMarks' || f.key === 'marksPerQuestion' || f.key === 'negativePerWrong';
            return (
              <Field key={f.key} id={`exam-${f.key}`} label={required ? f.label : `${f.label} (optional)`}
                inputMode={f.whole ? 'numeric' : 'decimal'} value={form.config[f.key]}
                error={shown(f.key, form.config[f.key])} onChange={(e) => setConfig(f.key, e.target.value)} />
            );
          })}
        </div>
        {usesQuestions && <p className="text-sm text-muted-foreground">Enter 0 negative marks if there is no penalty.</p>}
      </Card>

      <Card className="space-y-3 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Time taken, minutes (optional)" inputMode="decimal" {...text('timeTaken')} />
          <Field label="Position or rank (optional)" inputMode="numeric" {...text('rank')} />
        </div>
        <div className="space-y-1">
          <span className="text-sm font-medium">Result</span>
          <div className="flex flex-wrap gap-2">
            {RESULTS.map((result) => (
              <Choice key={result} selected={form.result === result} onClick={() => onChange({ result })}>
                {RESULT_LABELS[result]}
              </Choice>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor="exam-remark" className="text-sm font-medium">Remark (optional)</label>
          <textarea id="exam-remark" rows={3} maxLength={LIMITS.remark} value={form.remark}
            onChange={(e) => onChange({ remark: e.target.value })}
            className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary" />
        </div>
      </Card>
      {attempted && Object.keys(errors).some((k) => !k.startsWith('subject'))
        && <Alert tone="error">Fix the highlighted fields to continue.</Alert>}
    </div>
  );
}
