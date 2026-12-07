import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Modal } from '@/components/ui/modal';
import { BACKUP } from '@/config/backup';
import {
  COLLECTIONS, inBatches, parseBackup, planRestore, type BackupData, type CollectionName, type ParseResult, type RestoreMode,
} from '@/domain/backup/backup';
import { writeErrorMessage } from '@/lib/errors';
import type { BackupRepository } from '@/services/firebase/backupRepository';

const LABEL: Record<CollectionName, string> = {
  subjects: 'Subjects', topics: 'Topics', examDefaults: 'Exam defaults', exams: 'Exams', goals: 'Goals',
};

type Loaded = { name: string; result: ParseResult } | null;
type Outcome = { kind: 'done'; written: number } | { kind: 'failed'; written: number; total: number; message: string } | null;

export function RestoreSection({ existing, unreadable, repository, safetyCopyMade }: {
  existing: BackupData;
  unreadable: number;
  repository: BackupRepository;
  /** A full backup of the current data was made in this visit. */
  safetyCopyMade: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded>(null);
  const [mode, setMode] = useState<RestoreMode>('add');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const plan = useMemo(
    () => (loaded?.result.ok ? planRestore(loaded.result.backup, existing, mode) : null),
    [loaded, existing, mode],
  );

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setOutcome(null);
    setMode('add');                     // the safe choice is the default for every new file
    if (!file) return;
    setLoaded(file.size > BACKUP.maxFileBytes
      ? { name: file.name, result: { ok: false, errors: ['The file is too large to be one of this app\'s backups.'] } }
      : { name: file.name, result: parseBackup(await file.text()) });
  }

  async function restore() {
    if (!plan) return;
    setBusy(true);
    setProgress(0);
    const batches = inBatches(plan.writes);
    let written = 0;
    try {
      await repository.apply(batches, (count) => { written = count; setProgress(count); });
      setOutcome({ kind: 'done', written: plan.writes.length });
      setLoaded(null);
    } catch (caught) {
      setOutcome({ kind: 'failed', written, total: plan.writes.length, message: writeErrorMessage(caught) });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }
  const needsSafetyCopy = mode === 'replace' && !safetyCopyMade;
  const writes = plan?.writes.length ?? 0;

  return (
    <Card className="space-y-4 p-4">
      <div>
        <h2 className="font-semibold">Restore</h2>
        <p className="text-sm text-muted-foreground">
          Choose a backup file (or an exam export from Exam History). The whole file is checked first. If anything in it is invalid, nothing is stored. A restore never deletes anything.
        </p>
      </div>
      <div>
        <input ref={input} type="file" accept=".json,application/json" onChange={(e) => void choose(e)} className="sr-only" id="restore-file" />
        <Button variant="outline" onClick={() => input.current?.click()} disabled={busy}>Choose backup file…</Button>
        {loaded && <span className="ml-3 text-sm text-muted-foreground">{loaded.name}</span>}
      </div>

      {outcome?.kind === 'done' && (
        <Alert tone="success">Restored {outcome.written} record{outcome.written === 1 ? '' : 's'}. Your pages now show the restored data.</Alert>
      )}
      {outcome?.kind === 'failed' && (
        <Alert tone="error">
          {outcome.message} {outcome.written} of {outcome.total} records were written before it stopped. Nothing was half-written inside a group, and choosing the same file again will finish the job, because records already restored are recognised.
        </Alert>
      )}

      {loaded && !loaded.result.ok && (
        <Alert tone="error">
          <p className="font-medium">This file cannot be restored. Nothing was stored.</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{loaded.result.errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </Alert>
      )}

      {loaded?.result.ok && plan && (
        <div className="space-y-3">
          <p className="text-sm">
            File made {loaded.result.exportedAt ? new Date(loaded.result.exportedAt).toLocaleString() : 'at an unknown time'}. It passed every check.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">What restoring this file would do</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th scope="col" className="py-1 pr-3 font-medium">Records</th>
                  <th scope="col" className="px-2 text-right font-medium">New</th>
                  <th scope="col" className="px-2 text-right font-medium">Identical</th>
                  <th scope="col" className="px-2 text-right font-medium">Different</th>
                  <th scope="col" className="pl-2 text-right font-medium">Can't change</th>
                </tr>
              </thead>
              <tbody>
                {COLLECTIONS.map((name) => {
                  const c = plan.collections[name];
                  return (
                    <tr key={name} className="border-b border-border last:border-0">
                      <th scope="row" className="py-1 pr-3 text-left font-normal">{LABEL[name]}</th>
                      <td className="px-2 text-right tabular-nums">{c.added}</td>
                      <td className="px-2 text-right tabular-nums">{c.same}</td>
                      <td className="px-2 text-right tabular-nums">{c.differs}</td>
                      <td className="pl-2 text-right tabular-nums">{c.locked}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">If a record already exists with different content</legend>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="restore-mode" checked={mode === 'add'} onChange={() => setMode('add')} className="mt-1" />
              <span><strong>Add missing only</strong> (safest). Keep what is in the database, add what is not.</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="restore-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} className="mt-1" />
              <span><strong>Replace matching records</strong> with the version in the file. Anything you edited since the backup goes back to the older version.</span>
            </label>
          </fieldset>

          {plan.blockers.map((b) => <Alert key={b} tone="error">{b}</Alert>)}
          {plan.warnings.map((w) => <Alert key={w} tone="info">{w}</Alert>)}
          {unreadable > 0 && <Alert tone="info">{unreadable} stored record(s) in your database could not be read, so they are not compared with this file.</Alert>}
          {needsSafetyCopy && (
            <Alert tone="info">Replacing is hard to undo. Download a full backup of your current data above first, then this button unlocks.</Alert>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button disabled={busy || writes === 0 || plan.blockers.length > 0 || needsSafetyCopy} onClick={() => setConfirming(true)}>
              {writes === 0 ? 'Nothing to restore' : `Restore ${writes} record${writes === 1 ? '' : 's'}`}
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => setLoaded(null)}>Cancel</Button>
          </div>
        </div>
      )}

      {confirming && plan && (
        <Modal title="Restore these records?" onClose={() => setConfirming(false)} busy={busy}>
          <p className="mb-4 text-sm text-muted-foreground">
            {writes} record{writes === 1 ? '' : 's'} will be written ({mode === 'add' ? 'only ones that are missing' : 'including replacements'}). Nothing is deleted.
          </p>
          {busy && <p className="mb-3 text-sm" role="status">Written {progress} of {writes}…</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
            <Button onClick={() => void restore()} disabled={busy}>{busy ? 'Restoring…' : 'Restore'}</Button>
          </div>
        </Modal>
      )}
    </Card>
  );
}
