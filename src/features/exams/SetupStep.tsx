import { useState } from 'react';
import { TrackSwitcher } from '@/components/common/TrackSwitcher';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { CATEGORIES } from '@/config/categories';
import { DEFAULT_FIELDS } from '@/domain/examDefaults';
import { changeSetup, setupImpact, type ExamForm, type Setup } from '@/domain/examForm';
import { EXAM_TYPES, type ExamType } from '@/domain/models/exam';
import type { ExamDefaults } from '@/domain/models/examDefaults';
import { Choice } from './fields';

export const TYPE_LABELS: Record<ExamType, string> = { mcq: 'MCQ', subjective: 'Subjective', mixed: 'Mixed' };

export function SetupStep({ form, saved, onChange }: {
  form: ExamForm;
  saved: Record<string, ExamDefaults>;
  onChange: (next: ExamForm) => void;
}) {
  const [pending, setPending] = useState<Setup | null>(null);

  function request(next: Setup) {
    const impact = setupImpact(form, next, saved);
    if (impact.conflicts.length > 0 || impact.losesSubjects) setPending(next);
    else onChange(changeSetup(form, next, false));
  }

  const impact = pending && setupImpact(form, pending, saved);
  const choose = (replaceTyped: boolean) => {
    if (pending) onChange(changeSetup(form, pending, replaceTyped));
    setPending(null);
  };

  return (
    <Card className="space-y-5 p-4 sm:p-5">
      <div className="space-y-2">
        <h2 className="text-sm font-medium">Preparation track</h2>
        <TrackSwitcher value={form.trackId} onChange={(trackId) => request({ trackId, category: form.category })} />
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-medium">Exam category</h2>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Choice key={c.id} selected={form.category === c.id}
              onClick={() => request({ trackId: form.trackId, category: c.id })}>{c.label}</Choice>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          {form.category === 'daily' ? 'One subject, with optional topics.'
            : form.category === 'combined' ? 'Two or more subjects that you choose.'
              : 'Every active subject of this track is loaded for you.'}
        </p>
      </div>
      <div className="space-y-2">
        <h2 className="text-sm font-medium">Exam type</h2>
        <div className="flex flex-wrap gap-2">
          {EXAM_TYPES.map((type) => (
            <Choice key={type} selected={form.type === type} onClick={() => onChange({ ...form, type })}>
              {TYPE_LABELS[type]}
            </Choice>
          ))}
        </div>
      </div>

      {pending && impact && (
        <Modal title="Change the exam setup?" onClose={() => setPending(null)}>
          <div className="mb-4 space-y-2 text-sm text-muted-foreground">
            {impact.losesSubjects && <p>The subject results you entered belong to the other track and will be cleared.</p>}
            {impact.conflicts.length > 0 && (
              <p>
                The new defaults differ from what you typed for: {DEFAULT_FIELDS
                  .filter((f) => impact.conflicts.includes(f.key)).map((f) => f.label.toLowerCase()).join(', ')}.
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => setPending(null)}>Cancel</Button>
            {impact.conflicts.length > 0 ? (
              <>
                <Button variant="outline" onClick={() => choose(false)}>Keep my values</Button>
                <Button onClick={() => choose(true)}>Use new defaults</Button>
              </>
            ) : <Button onClick={() => choose(false)}>Change</Button>}
          </div>
        </Modal>
      )}
    </Card>
  );
}
