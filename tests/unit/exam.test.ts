import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  accuracy, formatNumber, mcqMarks, negativeMarks, partTotals, scorePercentage, skippedCount, sumTotals,
} from '../../src/domain/calculations/exam.ts';
import {
  changeSetup, checkExamForm, emptyDraft, formSubjects, localDate, newExamForm, normalizeSource, setupImpact,
  withDefaults, type ExamForm, type SubjectDraft,
} from '../../src/domain/examForm.ts';
import { examSchema } from '../../src/domain/models/exam.ts';
import type { Subject, Topic } from '../../src/domain/models/syllabus.ts';

const subject = (id: string, order: number, extra: Partial<Subject> = {}): Subject =>
  ({ id, order, name: id.toUpperCase(), trackId: 'bcs', active: true, ...extra });
const SUBJECTS = [subject('math', 1), subject('eng', 0), subject('off', 2, { active: false }), subject('algo', 0, { trackId: 'cse' })];
const topic = (id: string, subjectId: string): Topic => ({ id, subjectId, name: id, order: 0, trackId: 'bcs', active: true });
const TOPICS = [topic('t1', 'math'), topic('t2', 'math'), topic('e1', 'eng')];
const META = { now: 1000, today: '2026-12-05' };

const mcq = (total: string, correct: string, wrong: string, extra: Partial<SubjectDraft> = {}): SubjectDraft =>
  ({ ...emptyDraft(), mcq: { total, correct, wrong }, ...extra });

function form(change: Partial<ExamForm> = {}): ExamForm {
  const base = newExamForm('bcs', 'daily', '2026-12-05');
  return {
    ...base, name: 'Test', selected: ['math'], drafts: { math: mcq('20', '15', '4') },
    config: { ...base.config, totalMarks: '20', totalQuestions: '20', marksPerQuestion: '1', negativePerWrong: '0.5' },
    ...change,
  };
}
const check = (f: ExamForm) => checkExamForm(f, SUBJECTS, TOPICS, META);
const withConfig = (config: Partial<ExamForm['config']>, change: Partial<ExamForm> = {}) => {
  const f = form(change);
  return { ...f, config: { ...f.config, ...config } };
};

describe('calculations', () => {
  const part = { totalQuestions: 20, correct: 15, wrong: 4 };
  const scoring = { marksPerQuestion: 1, negativePerWrong: 0.5 };
  it('computes skipped, negative and obtained marks', () => {
    assert.equal(skippedCount(part), 1);
    assert.equal(negativeMarks(part, scoring), 2);
    assert.equal(mcqMarks(part, scoring), 13);
  });
  it('keeps accuracy and score percentage distinct', () => {
    assert.equal(formatNumber(accuracy(15, 4), '%'), '78.95%');
    assert.equal(scorePercentage(13, 20), 65);
  });
  it('returns null instead of dividing by zero, and allows negative scores', () => {
    assert.equal(accuracy(0, 0), null);
    assert.equal(scorePercentage(5, 0), null);
    assert.equal(formatNumber(null, '%'), '—');
    assert.equal(mcqMarks({ totalQuestions: 4, correct: 0, wrong: 4 }, scoring), -2);
  });
  it('handles decimal marks and rounds only for display', () => {
    const t = sumTotals([0.1, 0.2].map((m) => partTotals(undefined, { totalMarks: 1, obtainedMarks: m })));
    assert.equal(formatNumber(t.obtained), '0.3');
    assert.equal(formatNumber(1.005), '1.01');
    assert.equal(formatNumber(-0.0001), '0');
  });
  it('supports quarter and third negative marking', () => {
    assert.equal(mcqMarks(part, { marksPerQuestion: 2, negativePerWrong: 0.25 }), 29);
    assert.equal(formatNumber(mcqMarks(part, { marksPerQuestion: 1, negativePerWrong: 1 / 3 })), '13.67');
  });
});

describe('daily exam', () => {
  it('builds a valid record with no undefined values', () => {
    const { data, errors, gaps } = check(form());
    assert.deepEqual(errors, {});
    assert.deepEqual(gaps, []);
    assert.deepEqual(data!.subjectIds, ['math']);
    assert.equal(data!.source, '');
    assert.equal('rank' in data!, false);
    assert.equal('timeTakenMin' in data!.subjects[0]!, false);
    assert.deepEqual(JSON.parse(JSON.stringify(data)), data);
    assert.ok(examSchema.safeParse(data).success);
  });
  it('needs exactly one subject', () => {
    assert.ok(check(form({ selected: [] })).errors.subjects);
    assert.ok(check(form({ selected: ['math', 'eng'], drafts: { math: mcq('10', '1', '1'), eng: mcq('10', '1', '1') } })).errors.subjects);
  });
  it('rejects impossible or incomplete counts', () => {
    assert.ok(check(form({ drafts: { math: mcq('20', '15', '6') } })).errors['subject.math.mcq.wrong']);
    assert.ok(check(form({ drafts: { math: mcq('20', '15', '') } })).errors['subject.math.mcq.wrong']);
    assert.ok(check(form({ drafts: { math: mcq('20', '1.5', '0') } })).errors['subject.math.mcq.correct']);
    assert.ok(check(form({ drafts: { math: mcq('20', '-1', '0') } })).errors['subject.math.mcq.correct']);
  });
  it('requires a marking scheme for MCQ, accepting zero negative marking', () => {
    assert.ok(check(withConfig({ negativePerWrong: '' })).errors.negativePerWrong);
    assert.ok(check(withConfig({ marksPerQuestion: '' })).errors.marksPerQuestion);
    assert.ok(check(withConfig({ negativePerWrong: '0' })).data);
  });
  it('requires a name and a real date, and warns about future dates', () => {
    assert.ok(check(form({ name: '  ' })).errors.name);
    assert.ok(check(form({ date: '2026-02-30' })).errors.date);
    assert.equal(check(form({ date: '2027-01-01' })).warnings.length, 1);
  });
  it('blocks subjects larger than the exam and reports unassigned parts', () => {
    assert.ok(check(withConfig({ totalQuestions: '10' })).errors.subjects);
    assert.ok(check(withConfig({ totalQuestions: '', totalMarks: '10' })).errors.subjects);
    const partial = check(withConfig({ totalQuestions: '25', totalMarks: '25' }));
    assert.equal(partial.gaps.length, 2);
    assert.equal(partial.summary.overall.skipped, 1, 'unassigned questions are not skipped');
  });
});

describe('defaults and setup changes', () => {
  it('takes a Daily subject total from the exam total', () => {
    assert.equal(check(form({ drafts: { math: mcq('', '15', '4') } })).data!.subjects[0]!.mcq!.totalQuestions, 20);
  });
  it('fills untouched fields only', () => {
    const base = { ...newExamForm('bcs', 'full', '2026-12-05') };
    assert.equal(withDefaults(base, {}).config.totalMarks, '200');
    assert.equal(withDefaults(base, {}).config.marksPerQuestion, '');
    const typed = { ...base, touched: ['totalMarks' as const], config: { ...base.config, totalMarks: '100' } };
    assert.equal(withDefaults(typed, {}).config.totalMarks, '100');
    assert.equal(withDefaults(typed, {}).config.durationMin, '90');
  });
  it('reports what a change would replace, and applies the choice', () => {
    const typed = form({ category: 'daily', touched: ['totalMarks'] });
    const next = { trackId: 'bcs' as const, category: 'full' as const };
    assert.deepEqual(setupImpact(typed, next, {}), { conflicts: ['totalMarks'], losesSubjects: false });
    assert.equal(withDefaults(changeSetup(typed, next, true), {}).config.totalMarks, '200');
    assert.equal(withDefaults(changeSetup(typed, next, false), {}).config.totalMarks, '20');
  });
  it('drops subject entries when the track changes', () => {
    const cse = changeSetup(form(), { trackId: 'cse', category: 'daily' }, false);
    assert.deepEqual([cse.selected, cse.drafts], [[], {}]);
    assert.equal(setupImpact(form(), { trackId: 'cse', category: 'daily' }, {}).losesSubjects, true);
    assert.equal(changeSetup(form({ category: 'combined', selected: ['math', 'eng'] }), { trackId: 'bcs', category: 'daily' }, false).selected.length, 1);
  });
});

describe('subjective and mixed exams', () => {
  const written = (total: string, obtained: string): SubjectDraft => ({ ...emptyDraft(), written: { total, obtained } });
  it('does not ask for MCQ fields on a subjective exam', () => {
    const f = withConfig({ marksPerQuestion: '', negativePerWrong: '', totalQuestions: '999' },
      { type: 'subjective', drafts: { math: written('20', '12.5') } });
    const { data, errors } = check(f);
    assert.deepEqual(errors, {});
    assert.equal('scoring' in data!, false);
    assert.equal('totalQuestions' in data!, false);
    assert.equal('mcq' in data!.subjects[0]!, false);
  });
  it('refuses more marks than the paper', () => {
    assert.ok(check(form({ type: 'subjective', drafts: { math: written('20', '21') } })).errors['subject.math.written.obtained']);
  });
  it('adds both parts of a mixed exam, and allows only one part', () => {
    const f = withConfig({ totalMarks: '30' }, { type: 'mixed', drafts: { math: { ...mcq('20', '15', '4'), written: { total: '10', obtained: '7' } } } });
    assert.equal(check(f).summary.overall.obtained, 20);
    assert.ok(check(f).data);
    const only = check(withConfig({ totalMarks: '30' }, { type: 'mixed', drafts: { math: written('10', '7') } }));
    assert.ok(only.data);
    assert.ok(check(form({ type: 'mixed', drafts: { math: emptyDraft() } })).errors['subject.math.mcq.total']);
  });
});

describe('combined and full model tests', () => {
  const both = { math: mcq('10', '8', '2'), eng: mcq('10', '5', '1') };
  it('combined records only the selected subjects, in syllabus order', () => {
    const { data } = check(form({ category: 'combined', selected: ['math', 'eng'], drafts: both }));
    assert.deepEqual(data!.subjectIds, ['eng', 'math']);
    assert.ok(check(form({ category: 'combined' })).errors.subjects);
  });
  it('full model test loads all active subjects of its own track only', () => {
    assert.deepEqual(formSubjects(form({ category: 'full', selected: [] }), SUBJECTS).map((s) => s.id), ['eng', 'math']);
    assert.deepEqual(formSubjects(form({ category: 'full', trackId: 'cse' }), SUBJECTS).map((s) => s.id), ['algo']);
  });
  it('aggregates the whole paper', () => {
    const { data, summary } = check(form({ category: 'full', selected: [], drafts: both }));
    assert.ok(data);
    assert.deepEqual([summary.overall.correct, summary.overall.wrong, summary.overall.skipped, summary.overall.obtained], [13, 3, 4, 11.5]);
  });
  it('requires every subject unless you mark it as not in the paper', () => {
    const missing = check(form({ category: 'full', drafts: { math: mcq('20', '1', '1') } }));
    assert.ok(missing.errors['subject.eng.mcq.total']);
    const excluded = check(form({ category: 'full', drafts: { math: mcq('20', '1', '1'), eng: { ...emptyDraft(), excluded: true } } }));
    assert.deepEqual(excluded.data!.subjectIds, ['math']);
  });
});

describe('topics', () => {
  const tagged = (topics: SubjectDraft['topics'], ids = ['t1', 't2']) =>
    form({ drafts: { math: mcq('20', '15', '4', { topicIds: ids, topics }) } });
  const parts = (total: string, correct: string, wrong: string) => ({ mcq: { total, correct, wrong }, written: { total: '', obtained: '' } });
  it('keeps tags without inventing a breakdown', () => {
    const { data } = check(tagged({}));
    assert.deepEqual(data!.topicIds, ['t1', 't2']);
    assert.deepEqual(data!.subjects[0]!.topics, []);
  });
  it('stores a partial breakdown with name snapshots', () => {
    const { data } = check(tagged({ t1: parts('10', '8', '2') }));
    assert.deepEqual(data!.subjects[0]!.topics, [{ topicId: 't1', topicName: 't1', mcq: { totalQuestions: 10, correct: 8, wrong: 2 } }]);
  });
  it('rejects topics that exceed the subject, including skipped', () => {
    assert.ok(check(tagged({ t1: parts('10', '10', '0'), t2: parts('10', '6', '0') })).errors['subject.math.topics']);
    assert.ok(check(tagged({ t1: parts('5', '0', '0') })).errors['subject.math.topics']);
  });
  it('ignores topics of other subjects and untagged breakdowns', () => {
    const { data } = check(tagged({ t2: parts('5', '5', '0') }, ['e1', 't1']));
    assert.deepEqual(data!.topicIds, ['t1']);
    assert.deepEqual(data!.subjects[0]!.topics, []);
  });
});

describe('schema guard (also used for imports later)', () => {
  const good = check(form()).data!;
  it('rejects tampered records', () => {
    const s = good.subjects[0]!;
    for (const bad of [
      { ...good, subjectIds: ['eng'] },
      { ...good, scoring: undefined },
      { ...good, totalQuestions: 5 },
      { ...good, date: '2026-13-01' },
      { ...good, category: 'combined' },
      { ...good, subjects: [{ ...s, mcq: { totalQuestions: 1, correct: 2, wrong: 0 } }] },
    ]) assert.equal(examSchema.safeParse(bad).success, false);
  });
});

describe('helpers', () => {
  it('reuses existing source spellings', () => {
    assert.equal(normalizeSource('  live   mcq ', ['Live MCQ']), 'Live MCQ');
    assert.equal(normalizeSource(' New  App ', []), 'New App');
  });
  it('uses the local calendar date', () => {
    assert.equal(localDate(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
  });
});
