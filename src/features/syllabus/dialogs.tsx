import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { cleanName } from '@/domain/syllabus';
import { writeErrorMessage } from '@/lib/errors';

export function NameDialog({ title, initial = '', validate, onSave, onClose }: {
  title: string;
  initial?: string;
  validate: (name: string) => string | null;
  onSave: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(name);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await onSave(cleanName(name));
      onClose();
    } catch (caught) {
      setError(writeErrorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Input aria-label="Name" placeholder="Name" value={name} disabled={busy}
          onChange={(e) => { setName(e.target.value); setError(''); }} />
        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ConfirmDialog({ title, confirmLabel, onConfirm, onClose, children }: {
  title: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose} busy={busy}>
      <div className="mb-4 text-sm text-muted-foreground">{children}</div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="danger" disabled={busy}
          onClick={async () => { setBusy(true); await onConfirm(); onClose(); }}>
          {busy ? 'Working…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
