import { BookOpen, ChevronRight, Loader2, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { getPage } from '@/config/navigation';
import { parseTrackId, TRACKS } from '@/config/tracks';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { moveItem, nameError, nextOrder, presetSubjects, sortByOrder } from '@/domain/syllabus';
import { ConfirmDialog, NameDialog } from '@/features/syllabus/dialogs';
import { ItemActions } from '@/features/syllabus/ItemActions';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { useToast } from '@/features/toast/ToastProvider';
import { writeErrorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

type Dialog =
  | { type: 'addSubject' }
  | { type: 'addTopic'; subject: Subject }
  | { type: 'rename'; item: Subject | Topic }
  | { type: 'delete'; item: Subject | Topic };

const isTopic = (item: Subject | Topic): item is Topic => 'subjectId' in item;
const kindOf = (item: Subject | Topic) => (isTopic(item) ? 'topics' : 'subjects');

function DisabledBadge() {
  return <span className="rounded border border-border bg-muted px-1.5 text-xs text-muted-foreground">Disabled</span>;
}

export function SubjectsPage() {
  const { label, description } = getPage('subjects');
  const [params, setParams] = useSearchParams();
  const trackId = parseTrackId(params.get('track'));
  const trackLabel = TRACKS.find((t) => t.id === trackId)!.label;
  const { repository, status, subjects, topics, unreadable, retry } = useSyllabus();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const trackSubjects = sortByOrder(subjects.filter((s) => s.trackId === trackId));
  const topicsOf = (subjectId: string) => sortByOrder(topics.filter((t) => t.subjectId === subjectId));
  const siblingsOf = (item: Subject | Topic) =>
    isTopic(item) ? topicsOf(item.subjectId) : trackSubjects;

  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast(writeErrorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: Subject | Topic) {
    await run(async () => {
      const result = isTopic(item)
        ? await repository.deleteTopic(item.id)
        : await repository.deleteSubject(item.id, topicsOf(item.id).map((t) => t.id));
      if (result === 'in-use') {
        toast(`"${item.name}" is used by recorded exams. Disable it instead.`, 'error');
      } else {
        toast(`Deleted "${item.name}".`);
      }
    });
  }

  function actions(item: Subject | Topic, index: number, count: number) {
    return (
      <ItemActions name={item.name} active={item.active} first={index === 0} last={index === count - 1}
        disabled={busy}
        onMove={(direction) => run(() =>
          repository.reorder(kindOf(item), moveItem(siblingsOf(item), item.id, direction)))}
        onRename={() => setDialog({ type: 'rename', item })}
        onToggle={() => run(async () => {
          await repository.update(kindOf(item), item.id, { active: !item.active });
          toast(`${item.active ? 'Disabled' : 'Enabled'} "${item.name}".`);
        })}
        onDelete={() => setDialog({ type: 'delete', item })} />
    );
  }

  function toggleOpen(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <>
      <PageHeader title={label} description={description} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Preparation track" className="inline-flex rounded-md border border-border bg-card p-0.5">
          {TRACKS.map((track) => (
            <button key={track.id} type="button" aria-pressed={track.id === trackId}
              onClick={() => setParams({ track: track.id })}
              className={cn('h-8 rounded px-5 text-sm font-medium text-muted-foreground',
                track.id === trackId && 'bg-primary text-primary-foreground')}>
              {track.label}
            </button>
          ))}
        </div>
        {status === 'ready' && (
          <Button onClick={() => setDialog({ type: 'addSubject' })}>
            <Plus aria-hidden /> Add subject
          </Button>
        )}
      </div>

      {status === 'loading' && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading subjects…
        </p>
      )}
      {status === 'error' && (
        <Card className="space-y-3">
          <Alert tone="error">Subjects could not be loaded. Check your connection and database rules.</Alert>
          <Button onClick={retry}>Try again</Button>
        </Card>
      )}

      {status === 'ready' && unreadable > 0 && (
        <Alert tone="error">{unreadable} stored record(s) are malformed and hidden. Check them in Firebase Console.</Alert>
      )}

      {status === 'ready' && trackSubjects.length === 0 && (
        <EmptyState icon={<BookOpen aria-hidden />} title={`No ${trackLabel} subjects yet`}>
          <p>Add your own with “Add subject”.</p>
          {trackId === 'bcs' && (
            <>
              <Button variant="outline" className="mt-4" disabled={busy}
                onClick={() => run(async () => {
                  await repository.addPreset(presetSubjects());
                  toast('Added 10 BCS subjects.');
                })}>
                Add the 10 BCS preliminary subjects
              </Button>
              <p className="mt-2">Check the list against the current PSC notice. You can edit it.</p>
            </>
          )}
        </EmptyState>
      )}

      {status === 'ready' && trackSubjects.length > 0 && (
        <ul className="space-y-2">
          {trackSubjects.map((subject, index) => {
            const list = topicsOf(subject.id);
            const expanded = open.has(subject.id);
            return (
              <li key={subject.id} className="rounded-lg border border-border bg-card">
                <div className="flex flex-wrap items-center gap-2 p-2">
                  <button type="button" aria-expanded={expanded} onClick={() => toggleOpen(subject.id)}
                    className="flex min-w-48 flex-1 items-center gap-2 rounded-md p-1 text-left">
                    <ChevronRight aria-hidden className={cn('size-4 shrink-0', expanded && 'rotate-90')} />
                    <span className={cn('font-medium break-words', !subject.active && 'text-muted-foreground')}>
                      {subject.name}
                    </span>
                    <span className="text-xs whitespace-nowrap text-muted-foreground">
                      {list.length} {list.length === 1 ? 'topic' : 'topics'}
                    </span>
                    {!subject.active && <DisabledBadge />}
                  </button>
                  {actions(subject, index, trackSubjects.length)}
                </div>

                {expanded && (
                  <div className="space-y-1 border-t border-border p-2 sm:pl-8">
                    {list.length === 0 && <p className="p-1 text-sm text-muted-foreground">No topics yet.</p>}
                    <ul>
                      {list.map((topic, topicIndex) => (
                        <li key={topic.id} className="flex flex-wrap items-center gap-2 rounded-md px-1 hover:bg-muted">
                          <span className={cn('min-w-40 flex-1 text-sm break-words', !topic.active && 'text-muted-foreground')}>
                            {topic.name} {!topic.active && <DisabledBadge />}
                          </span>
                          {actions(topic, topicIndex, list.length)}
                        </li>
                      ))}
                    </ul>
                    <Button variant="outline" className="h-9" onClick={() => setDialog({ type: 'addTopic', subject })}>
                      <Plus aria-hidden /> Add topic
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {dialog?.type === 'addSubject' && (
        <NameDialog title={`Add ${trackLabel} subject`} onClose={() => setDialog(null)}
          validate={(name) => nameError(name, trackSubjects)}
          onSave={async (name) => {
            await repository.addSubject({ trackId, name, order: nextOrder(trackSubjects), active: true });
            toast(`Added "${name}".`);
          }} />
      )}
      {dialog?.type === 'addTopic' && (
        <NameDialog title={`Add topic to ${dialog.subject.name}`} onClose={() => setDialog(null)}
          validate={(name) => nameError(name, topicsOf(dialog.subject.id))}
          onSave={async (name) => {
            await repository.addTopic({
              trackId: dialog.subject.trackId, subjectId: dialog.subject.id, name,
              order: nextOrder(topicsOf(dialog.subject.id)), active: true,
            });
            toast(`Added "${name}".`);
          }} />
      )}
      {dialog?.type === 'rename' && (
        <NameDialog title={`Rename ${dialog.item.name}`} initial={dialog.item.name} onClose={() => setDialog(null)}
          validate={(name) => nameError(name, siblingsOf(dialog.item), dialog.item.id)}
          onSave={async (name) => {
            await repository.update(kindOf(dialog.item), dialog.item.id, { name });
            toast(`Renamed to "${name}".`);
          }} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmDialog title={`Delete ${dialog.item.name}?`} confirmLabel="Delete"
          onClose={() => setDialog(null)} onConfirm={() => remove(dialog.item)}>
          This is permanent.
          {!isTopic(dialog.item) && topicsOf(dialog.item.id).length > 0 &&
            ` Its ${topicsOf(dialog.item.id).length} topic(s) will be deleted too.`}
          {' '}Items used by a recorded exam are kept.
        </ConfirmDialog>
      )}
    </>
  );
}
