import { Link } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { backupStatus } from '@/domain/backup/status';
import { useExams } from '@/features/exams/ExamsProvider';
import { useBackupMeta } from './useBackup';

/** Shown only when it is useful: you have exams and no recent backup covers them. */
export function BackupReminder() {
  const { meta } = useBackupMeta();
  const { exams, status } = useExams();
  if (status !== 'ready' || meta === undefined) return null;
  const s = backupStatus(meta, exams, Date.now());
  if (!s.due) return null;
  return (
    <Alert tone="info">
      {s.state === 'never'
        ? 'You have not made a backup yet. '
        : `${s.changedExams} exam${s.changedExams === 1 ? ' has' : 's have'} been added, restored or edited since your last backup, ${s.daysSince} days ago. `}
      <Link className="font-medium text-primary underline" to="/backup">Make a backup</Link>
    </Alert>
  );
}
