// Turns a saved exam back into the entry form without changing anything in it.
import { DEFAULT_FIELDS, toFieldValues } from './examDefaults.ts';
import { emptyDraft, newExamForm, type ExamForm, type PartsText } from './examForm.ts';
import type { Exam, SubjectResult, TopicResult } from './models/exam.ts';
import type { Subject, Topic } from './models/syllabus.ts';

const text = (value: number | undefined) => (value === undefined ? '' : String(value));

const partsText = ({ mcq, written }: Pick<SubjectResult | TopicResult, 'mcq' | 'written'>): PartsText => ({
  mcq: { total: text(mcq?.totalQuestions), correct: text(mcq?.correct), wrong: text(mcq?.wrong) },
  written: { total: text(written?.totalMarks), obtained: text(written?.obtainedMarks) },
});

/**
 * The syllabus as this exam needs it: subjects and topics it uses stay selectable even if
 * since disabled, and keep the names they were recorded under.
 */
export function editingSyllabus(exam: Exam, subjects: readonly Subject[], topics: readonly Topic[]) {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  for (const result of exam.subjects) {
    const current = subjectMap.get(result.subjectId);
    subjectMap.set(result.subjectId, {
      id: result.subjectId, trackId: exam.trackId, name: result.subjectName,
      order: current?.order ?? 1e6, active: true,
    });
    for (const id of result.topicIds) {
      const topic = topicMap.get(id);
      const recorded = result.topics.find((t) => t.topicId === id)?.topicName;
      topicMap.set(id, {
        id, trackId: exam.trackId, subjectId: result.subjectId,
        name: recorded ?? topic?.name ?? 'Deleted topic', order: topic?.order ?? 1e6, active: true,
      });
    }
  }
  return { subjects: [...subjectMap.values()], topics: [...topicMap.values()] };
}

export function examToForm(exam: Exam, subjects: readonly Subject[]): ExamForm {
  const drafts: ExamForm['drafts'] = {};
  // Subjects added after this Full Model Test was taken must not become required.
  if (exam.category === 'full') {
    for (const s of subjects) {
      if (s.trackId === exam.trackId) drafts[s.id] = { ...emptyDraft(), excluded: true };
    }
  }
  for (const result of exam.subjects) {
    drafts[result.subjectId] = {
      ...emptyDraft(), ...partsText(result),
      time: text(result.timeTakenMin), remark: result.remark ?? '',
      topicIds: [...result.topicIds],
      topics: Object.fromEntries(result.topics.map((t) => [t.topicId, partsText(t)])),
    };
  }
  return {
    ...newExamForm(exam.trackId, exam.category, exam.date),
    type: exam.type, name: exam.name, source: exam.source, result: exam.result,
    rank: text(exam.rank), timeTaken: text(exam.timeTakenMin), remark: exam.remark ?? '',
    config: toFieldValues({
      totalMarks: exam.totalMarks, totalQuestions: exam.totalQuestions, durationMin: exam.durationMin,
      marksPerQuestion: exam.scoring?.marksPerQuestion, negativePerWrong: exam.scoring?.negativePerWrong,
    }),
    // Every field counts as typed, so today's defaults never leak into an old record.
    touched: DEFAULT_FIELDS.map((f) => f.key),
    selected: exam.category === 'full' ? [] : exam.subjects.map((s) => s.subjectId),
    drafts,
  };
}
