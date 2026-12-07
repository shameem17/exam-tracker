import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { Select } from '@/components/ui/select';
import { CATEGORIES } from '@/config/categories';
import type { TrackId } from '@/config/tracks';
import { GOAL_KINDS, GOAL_PERIODS, GOAL_SCOPES, goalSchema, type Goal, type GoalData } from '@/domain/models/goal';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { Choice, Field } from '@/features/exams/fields';
import { writeErrorMessage } from '@/lib/errors';

const KIND_LABEL = { exams: 'Number of exams', accuracy: 'Accuracy', score: 'Score' } as const;
const PERIOD_LABEL = { week: 'Weekly', month: 'Monthly' } as const;
const SCOPE_LABEL = { overall: 'All subjects', subject: 'One subject', topic: 'One topic' } as const;

export function GoalForm({ track, existing, subjects, topics, onSave, onClose }: {
  track: TrackId;
  existing?: Goal;
  subjects: Subject[];
  topics: Topic[];
  onSave: (data: GoalData) => Promise<void>;
  onClose: () => void;
}) {
  const [category, setCategory] = useState(existing?.category ?? 'daily');
  const [period, setPeriod] = useState(existing?.period ?? 'week');
  const [kind, setKind] = useState(existing?.kind ?? 'exams');
  const [scope, setScope] = useState(existing?.scope ?? 'overall');
  const [subjectId, setSubjectId] = useState(existing?.subjectId ?? '');
  const [topicId, setTopicId] = useState(existing?.topicId ?? '');
  const [target, setTarget] = useState(existing ? String(existing.target) : '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const trackSubjects = subjects.filter((s) => s.trackId === track && (s.active || s.id === subjectId));
  const subjectTopics = topics.filter((t) => t.subjectId === subjectId && (t.active || t.id === topicId));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const now = Date.now();
    const parsed = goalSchema.safeParse({
      schemaVersion: 1, trackId: track, category, kind, period, scope,
      ...(scope !== 'overall' && subjectId ? { subjectId } : {}),
      ...(scope === 'topic' && topicId ? { topicId } : {}),
      target: target.trim() === '' ? NaN : Number(target),
      active: existing?.active ?? true, createdAt: existing?.createdAt ?? now, updatedAt: now,
    });
    if (!parsed.success) {
      const first = parsed.error.issues[0]!;
      return setError(first.path[0] === 'target' ? (first.code === 'custom' ? first.message : 'Enter a target above zero.')
        : first.path[0] === 'subjectId' ? 'Choose a subject.' : first.path[0] === 'topicId' ? 'Choose a topic.' : first.message);
    }
    setBusy(true);
    try {
      await onSave(parsed.data);
      onClose();
    } catch (caught) {
      setError(writeErrorMessage(caught));
      setBusy(false);
    }
  }

  const group = <T extends string>(label: string, ids: readonly T[], value: T, set: (v: T) => void, names: Record<T, string>) => (
    <div role="group" aria-label={label} className="space-y-1">
      <div className="text-sm font-medium">{label}</div>
      <div className="flex flex-wrap gap-2">
        {ids.map((id) => <Choice key={id} selected={value === id} onClick={() => { set(id); setError(''); }}>{names[id]}</Choice>)}
      </div>
    </div>
  );

  return (
    <Modal title={existing ? 'Edit goal' : 'New goal'} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <p className="text-sm text-muted-foreground">For {track.toUpperCase()}. Only exams of the chosen category count.</p>
        {group('Exam category', CATEGORIES.map((c) => c.id), category, setCategory,
          Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<'daily' | 'combined' | 'full', string>)}
        {group('Repeats', GOAL_PERIODS, period, setPeriod, PERIOD_LABEL)}
        {group('Measure', GOAL_KINDS, kind, (k) => { setKind(k); setError(''); }, KIND_LABEL)}
        {group('Applies to', GOAL_SCOPES, scope, setScope, SCOPE_LABEL)}
        {scope !== 'overall' && (
          <div className="space-y-1">
            <label htmlFor="g-subject" className="text-sm font-medium">Subject</label>
            <Select id="g-subject" value={subjectId} onChange={(e) => { setSubjectId(e.target.value); setTopicId(''); setError(''); }}>
              <option value="">Choose a subject</option>
              {trackSubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </div>
        )}
        {scope === 'topic' && (
          <div className="space-y-1">
            <label htmlFor="g-topic" className="text-sm font-medium">Topic</label>
            <Select id="g-topic" value={topicId} disabled={!subjectId} onChange={(e) => { setTopicId(e.target.value); setError(''); }}>
              <option value="">Choose a topic</option>
              {subjectTopics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </div>
        )}
        <Field id="g-target" label={kind === 'exams' ? 'Exams per period' : `Target ${kind} (%)`} inputMode="decimal"
          value={target} onChange={(e) => { setTarget(e.target.value); setError(''); }} />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save goal'}</Button>
        </div>
      </form>
    </Modal>
  );
}
