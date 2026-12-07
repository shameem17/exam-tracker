import { useState } from 'react';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { getPage } from '@/config/navigation';
import { backupStatus } from '@/domain/backup/status';
import { ExportSection } from '@/features/backup/ExportSection';
import { RestoreSection } from '@/features/backup/RestoreSection';
import { StatusCard } from '@/features/backup/StatusCard';
import { useAllData, useBackupMeta } from '@/features/backup/useBackup';

export function BackupPage() {
  const { label, description } = getPage('backup');
  const all = useAllData();
  const { repository, meta } = useBackupMeta();
  const [safetyCopyMade, setSafetyCopyMade] = useState(false);

  if (all.status === 'error') return <LoadError message="Your data could not be loaded." onRetry={all.retry} />;
  if (all.status === 'loading' || meta === undefined) return <Loading label="Loading your data from the server…" />;

  const status = backupStatus(meta, all.data.exams, Date.now());
  return (
    <>
      <PageHeader title={label} description={description} />
      <StatusCard meta={meta} status={status} unreadable={all.unreadable} />
      <ExportSection data={all.data} repository={repository} onBackedUp={() => setSafetyCopyMade(true)} />
      <RestoreSection existing={all.data} unreadable={all.unreadable} repository={repository} safetyCopyMade={safetyCopyMade} />
    </>
  );
}
