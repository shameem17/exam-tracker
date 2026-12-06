import { Link, useNavigate, useParams } from 'react-router';
import { LoadError, Loading } from '@/components/common/LoadState';
import { PageHeader } from '@/components/common/PageHeader';
import { Alert } from '@/components/ui/alert';
import { examPath } from '@/config/navigation';
import { editingSyllabus, examToForm } from '@/domain/examEdit';
import { useExamDefaults } from '@/features/defaults/useExamDefaults';
import { useExams } from '@/features/exams/ExamsProvider';
import { ExamWizard } from '@/features/exams/ExamWizard';
import { useSyllabus } from '@/features/syllabus/useSyllabus';

export function EditExamPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const exams = useExams();
  const syllabus = useSyllabus();
  const defaults = useExamDefaults();
  const exam = exams.exams.find((e) => e.id === id);
  const header = <PageHeader title="Edit exam" description="The saved record changes only when you press Save changes." />;
  const parts = [exams, syllabus, defaults];

  if (parts.some((p) => p.status === 'error')) {
    return <>{header}<LoadError message="The exam could not be loaded." onRetry={() => parts.forEach((p) => p.retry())} /></>;
  }
  if (parts.some((p) => p.status === 'loading')) return <>{header}<Loading label="Loading…" /></>;
  if (!exam) {
    return (
      <>
        {header}
        <Alert tone="error">This exam was not found. <Link to="/exams" className="underline">Back to history</Link></Alert>
      </>
    );
  }

  const scoped = editingSyllabus(exam, syllabus.subjects, syllabus.topics);
  return (
    <>
      {header}
      <ExamWizard key={id} draftKey={id} subjects={scoped.subjects} topics={scoped.topics} savedDefaults={defaults.saved}
        initialForm={() => examToForm(exam, scoped.subjects)} initialStep={1}
        editing={{ createdAt: exam.createdAt, updatedAt: exam.updatedAt }} newId={() => id}
        save={(examId, data, draft) => exams.repository.update(examId, data, draft.baseUpdatedAt ?? exam.updatedAt)}
        onSaved={() => navigate(examPath(id))} />
    </>
  );
}
