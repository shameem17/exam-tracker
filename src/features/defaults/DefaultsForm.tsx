import { useEffect, useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  DEFAULT_FIELDS, defaultsWarnings, parseFieldValues, toFieldValues, type FieldValues,
} from '@/domain/examDefaults';
import type { ExamDefaults } from '@/domain/models/examDefaults';
import { ConfirmDialog } from '@/features/syllabus/dialogs';
import { useToast } from '@/features/toast/ToastProvider';
import { writeErrorMessage } from '@/lib/errors';

export function DefaultsForm({ id, title, current, isSaved, onSave, onReset }: {
  id: string;
  title: string;
  current: ExamDefaults;
  isSaved: boolean;
  onSave: (data: ExamDefaults) => Promise<void>;
  onReset: () => Promise<void>;
}) {
  // Null while untouched, so the fields follow the database. A draft is never overwritten by it.
  const [draft, setDraft] = useState<FieldValues | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const toast = useToast();

  const values = draft ?? toFieldValues(current);
  const parsed = parseFieldValues(values);
  const warnings = parsed.ok ? defaultsWarnings(parsed.data) : [];

  useEffect(() => {
    if (!draft) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!parsed.ok) return;
    setBusy(true);
    try {
      await onSave(parsed.data);
      setDraft(null);
      toast(`Saved ${title} defaults.`);
    } catch (error) {
      toast(writeErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    try {
      await onReset();
      setDraft(null);
      toast(`Reset ${title} defaults.`);
    } catch (error) {
      toast(writeErrorMessage(error), 'error');
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <form onSubmit={submit} noValidate aria-label={title} className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-semibold">{title}</h3>
          <span className="text-xs text-muted-foreground">
            {draft ? 'Unsaved changes' : isSaved ? 'Saved by you' : 'Not saved yet'}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEFAULT_FIELDS.map((field) => {
            const error = parsed.ok ? undefined : parsed.errors[field.key];
            const inputId = `${id}-${field.key}`;
            return (
              <div key={field.key} className="space-y-1">
                <label htmlFor={inputId} className="text-sm font-medium">{field.label}</label>
                <Input id={inputId} inputMode={field.whole ? 'numeric' : 'decimal'} placeholder="Not set"
                  value={values[field.key]} disabled={busy} aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  className={error ? 'border-danger' : undefined}
                  onChange={(e) => setDraft({ ...values, [field.key]: e.target.value })} />
                {error && <p id={`${inputId}-error`} className="text-sm text-danger">{error}</p>}
              </div>
            );
          })}
        </div>
        {warnings.map((warning) => <Alert key={warning}>{warning} You can still save.</Alert>)}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !parsed.ok || (!draft && isSaved)}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
          {draft && <Button variant="outline" disabled={busy} onClick={() => setDraft(null)}>Discard changes</Button>}
          {isSaved && !draft && <Button variant="ghost" onClick={() => setConfirming(true)}>Reset</Button>}
        </div>
      </form>
      {confirming && (
        <ConfirmDialog title={`Reset ${title} defaults?`} confirmLabel="Reset"
          onClose={() => setConfirming(false)} onConfirm={reset}>
          Your saved values are removed and the starting values return. Recorded exams do not change.
        </ConfirmDialog>
      )}
    </Card>
  );
}
