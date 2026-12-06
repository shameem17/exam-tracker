import { Link } from 'react-router';
import { Alert } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { formSubjects, type ExamForm, type FormCheck } from '@/domain/examForm';
import type { Subject, Topic } from '@/domain/models/syllabus';
import { sortByOrder } from '@/domain/syllabus';
import { figureItems } from './figureItems';
import { Choice, Figures } from './fields';
import { SubjectCard } from './SubjectCard';

export function SubjectsStep({ form, subjects, topics, check, attempted, onChange }: {
  form: ExamForm;
  subjects: Subject[];
  topics: Topic[];
  check: FormCheck;
  attempted: boolean;
  onChange: (change: Partial<ExamForm>) => void;
}) {
  const available = sortByOrder(subjects.filter((s) => s.trackId === form.trackId && s.active));
  const chosen = formSubjects(form, subjects);
  const { overall } = check.summary;

  if (available.length === 0) {
    return (
      <Alert>
        This track has no active subjects.{' '}
        <Link to="/subjects" className="font-medium underline">Add them in Subjects &amp; Topics</Link>.
        Your exam details are kept.
      </Alert>
    );
  }

  const toggle = (id: string) => {
    if (form.category === 'daily') return onChange({ selected: [id] });
    onChange({
      selected: form.selected.includes(id) ? form.selected.filter((s) => s !== id) : [...form.selected, id],
    });
  };
  const showTotalError = check.errors.subjects && (attempted || overall.questions > 0 || overall.marks > 0);

  return (
    <div className="space-y-4">
      {form.category !== 'full' && (
        <Card className="space-y-2 p-4 sm:p-5">
          <h2 className="text-sm font-medium">{form.category === 'daily' ? 'Subject' : 'Subjects (two or more)'}</h2>
          <div className="flex flex-wrap gap-2">
            {available.map((s) => (
              <Choice key={s.id} selected={form.selected.includes(s.id)} onClick={() => toggle(s.id)}>{s.name}</Choice>
            ))}
          </div>
        </Card>
      )}

      {chosen.map((subject) => (
        <SubjectCard key={subject.id} subject={subject} form={form} errors={check.errors} attempted={attempted}
          topics={sortByOrder(topics.filter((t) => t.subjectId === subject.id))}
          totals={check.summary.subjects.find((s) => s.subjectId === subject.id)?.totals}
          onChange={(draft) => onChange({ drafts: { ...form.drafts, [subject.id]: draft } })} />
      ))}

      {chosen.length > 0 && (
        <Card className="space-y-2 p-4 sm:p-5" aria-label="Exam total" role="group">
          <h2 className="text-sm font-medium">Exam total so far</h2>
          <Figures items={figureItems(form.type, overall, Number(form.config.totalMarks) || 0)} />
        </Card>
      )}
      {showTotalError && <Alert tone="error">{check.errors.subjects}</Alert>}
      {attempted && !showTotalError && Object.keys(check.errors).length > 0
        && <Alert tone="error">Fix the highlighted fields to continue.</Alert>}
    </div>
  );
}
