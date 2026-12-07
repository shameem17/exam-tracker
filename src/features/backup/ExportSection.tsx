import { Download } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { BACKUP } from '@/config/backup';
import { buildBackup, type BackupData } from '@/domain/backup/backup';
import { examsCsv, subjectResultsCsv, topicResultsCsv } from '@/domain/backup/csv';
import { localDate } from '@/domain/examForm';
import { downloadJson, downloadText } from '@/lib/download';
import { writeErrorMessage } from '@/lib/errors';
import type { BackupRepository } from '@/services/firebase/backupRepository';

export function ExportSection({ data, repository, onBackedUp }: {
  data: BackupData;
  repository: BackupRepository;
  /** Called after a full backup file has been created. */
  onBackedUp?: () => void;
}) {
  const [problem, setProblem] = useState('');
  const [saved, setSaved] = useState('');
  const today = localDate(new Date());
  const none = data.exams.length === 0;

  async function fullBackup() {
    setProblem('');
    const now = new Date();
    downloadJson(`exam-tracker-backup-${today}.json`, buildBackup(data, now));
    const n = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
    setSaved(`Backup file created with ${n(data.exams.length, 'exam')}, ${n(data.subjects.length, 'subject')}, ${n(data.topics.length, 'topic')} and ${n(data.goals.length, 'goal')}.`);
    onBackedUp?.();
    try {
      await repository.saveMeta({
        lastBackupAt: now.getTime(), lastBackupExamCount: data.exams.length,
        ...(data.exams.length <= BACKUP.maxTrackedExams ? { lastBackupExamIds: data.exams.map((e) => e.id) } : {}),
      });
    } catch (caught) {
      setProblem(`The file was created, but the backup date could not be saved: ${writeErrorMessage(caught)}`);
    }
  }

  const csv = (name: string, text: string) => downloadText(`exam-tracker-${name}-${today}.csv`, text, 'text/csv;charset=utf-8', true);

  return (
    <Card className="space-y-4 p-4">
      <div>
        <h2 className="font-semibold">Export</h2>
        <p className="text-sm text-muted-foreground">Files are saved on this device. Nothing is sent anywhere.</p>
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-medium">Full backup (JSON)</h3>
        <p className="text-sm text-muted-foreground">Exams, subjects, topics, exam defaults and goals. This is the file you can restore from.</p>
        <Button onClick={() => void fullBackup()} disabled={none}><Download className="size-4" aria-hidden /> Download full backup</Button>
        {none && <p className="text-sm text-muted-foreground">Record an exam first.</p>}
        {saved && <Alert tone="success">{saved}</Alert>}
        {problem && <Alert tone="error">{problem}</Alert>}
      </div>
      <div className="space-y-2">
        <h3 className="text-sm font-medium">Spreadsheet files (CSV)</h3>
        <p className="text-sm text-muted-foreground">
          For Excel or Google Sheets. Accuracy, skipped, marks and score are the app's own calculations. These files cannot be restored and do not count as a backup.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={none} onClick={() => csv('exams', examsCsv(data.exams))}>Exams</Button>
          <Button variant="outline" disabled={none} onClick={() => csv('subject-results', subjectResultsCsv(data.exams))}>Subject results</Button>
          <Button variant="outline" disabled={none} onClick={() => csv('topic-results', topicResultsCsv(data.exams))}>Topic results</Button>
        </div>
      </div>
    </Card>
  );
}
