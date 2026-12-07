import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import type { BackupMeta, BackupStatus } from '@/domain/backup/status';

export function StatusCard({ meta, status, unreadable }: { meta: BackupMeta | null; status: BackupStatus; unreadable: number }) {
  const when = meta ? new Date(meta.lastBackupAt).toLocaleString() : '';
  return (
    <Card className="space-y-2 p-4">
      <h2 className="font-semibold">Backup status</h2>
      {status.state === 'empty' && <p className="text-sm text-muted-foreground">You have no exams yet, so there is nothing to protect.</p>}
      {status.state === 'never' && <p className="text-sm">No backup has been made yet. You have {status.changedExams} exam{status.changedExams === 1 ? '' : 's'} stored only in the database.</p>}
      {(status.state === 'current' || status.state === 'changed') && meta && (
        <p className="text-sm">
          Last backup file created {when} ({status.daysSince === 0 ? 'today' : `${status.daysSince} day${status.daysSince === 1 ? '' : 's'} ago`}, {meta.lastBackupExamCount} exam{meta.lastBackupExamCount === 1 ? '' : 's'}).{' '}
          {status.state === 'current' ? 'No exam has changed since.' : `${status.changedExams} exam${status.changedExams === 1 ? ' has' : 's have'} been added, restored or edited since.`}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        This records when a file was created on this device. The app cannot tell whether you kept it, so store it somewhere safe, such as a cloud drive.
      </p>
      {unreadable > 0 && (
        <Alert tone="error">{unreadable} stored record(s) fail validation and cannot be included in a backup. They are not lost, but they are not protected by this file either.</Alert>
      )}
    </Card>
  );
}
