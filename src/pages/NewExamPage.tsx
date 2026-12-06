import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { examPath } from '@/config/navigation';
import { localDate, newExamForm } from '@/domain/examForm';
import type { ExamData } from '@/domain/models/exam';
import { useAuth } from '@/features/auth/AuthContext';
import { useExamDefaults } from '@/features/defaults/useExamDefaults';
import { ExamWizard } from '@/features/exams/ExamWizard';
import { ExamSummary } from '@/features/exams/ReviewStep';
import { useSyllabus } from '@/features/syllabus/useSyllabus';
import { createExamRepository } from '@/services/firebase/examRepository';

export function NewExamPage() {
  const { services } = useAuth();
  const repository = useMemo(() => createExamRepository(services.db), [services.db]);
  const syllabus = useSyllabus();
  const defaults = useExamDefaults();
  const [saved, setSaved] = useState<{ id: string; data: ExamData } | null>(null);

  if (saved) {
    return (
      <>
        <PageHeader title="Exam saved" description="These figures are calculated from what was stored." />
        <ExamSummary exam={saved.data} />
        <div className="flex flex-wrap items-center gap-4">
          <Button onClick={() => setSaved(null)}>Record another exam</Button>
          <Link to={examPath(saved.id)} className="text-sm font-medium text-primary underline">Open full report</Link>
        </div>
      </>
    );
  }

  const header = <PageHeader title="Record exam" description="Nothing is stored until you press Save on the last step." />;
  if (syllabus.status === 'error' || defaults.status === 'error') {
    return (
      <>
        {header}
        <LoadError message="Your subjects or defaults could not be loaded."
          onRetry={() => { syllabus.retry(); defaults.retry(); }} />
      </>
    );
  }
  if (syllabus.status === 'loading' || defaults.status === 'loading') {
    return <>{header}<Loading label="Loading…" /></>;
  }

  return (
    <>
      {header}
      {(syllabus.unreadable > 0 || defaults.unreadable > 0)
        && <Alert tone="error">Some stored records could not be read and are not used here.</Alert>}
      <ExamWizard draftKey="new" subjects={syllabus.subjects} topics={syllabus.topics} savedDefaults={defaults.saved}
        initialForm={() => newExamForm('bcs', 'daily', localDate(new Date()))}
        newId={repository.newId} save={(id, data) => repository.create(id, data)}
        onSaved={(id, data) => setSaved({ id, data })} />
    </>
  );
}
