import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { goalSentence } from '../../src/domain/goalText.ts';
import { goalPeriod, goalProgress, periodRange } from '../../src/domain/goals.ts';
import { goalSchema, type Goal } from '../../src/domain/models/goal.ts';
import type { Exam, SubjectResult } from '../../src/domain/models/exam.ts';

const sub = (id: string, total: number, correct: number, wrong: number, topic?: string): SubjectResult =>
  ({ subjectId: id, subjectName: id, mcq: { totalQuestions: total, correct, wrong }, topicIds: topic ? [topic] : [], topics: [] });
let n = 0;
function exam(date: string, subjects: SubjectResult[], change: Partial<Exam> = {}): Exam {
  n += 1;
  return {
    id: `e${n}`, schemaVersion: 1, trackId: 'bcs', category: 'daily', type: 'mcq', name: `E${n}`, date, source: '',
    totalMarks: subjects.reduce((s, r) => s + r.mcq!.totalQuestions, 0),
    scoring: { marksPerQuestion: 1, negativePerWrong: 0.5 }, result: 'na', createdAt: n, updatedAt: n, ...change,
    subjects, subjectIds: subjects.map((s) => s.subjectId), topicIds: subjects.flatMap((s) => s.topicIds),
  };
}
const goal = (change: Partial<Goal> = {}): Goal => ({
  id: 'g', schemaVersion: 1, trackId: 'bcs', category: 'daily', kind: 'exams', period: 'week', scope: 'overall',
  target: 3, active: true, createdAt: 1, updatedAt: 1, ...change,
});

describe('periods', () => {
  it('weeks start on Saturday and include both ends', () => {
    // 2026-12-07 is a Monday; its week runs Saturday 5th to Friday 11th.
    assert.deepEqual(periodRange('week', '2026-12-07'), { from: '2026-12-05', to: '2026-12-11' });
    assert.deepEqual(periodRange('week', '2026-12-05'), { from: '2026-12-05', to: '2026-12-11' });   // a Saturday
    assert.deepEqual(periodRange('week', '2026-12-11'), { from: '2026-12-05', to: '2026-12-11' });   // a Friday
    assert.deepEqual(periodRange('week', '2026-12-07', 1), { from: '2026-11-28', to: '2026-12-04' });
  });
  it('months follow the calendar, across years and leap years', () => {
    assert.deepEqual(periodRange('month', '2026-12-07'), { from: '2026-12-01', to: '2026-12-31' });
    assert.deepEqual(periodRange('month', '2026-12-07', 1), { from: '2026-11-01', to: '2026-11-30' });
    assert.deepEqual(periodRange('month', '2026-01-15', 1), { from: '2025-12-01', to: '2025-12-31' });
    assert.deepEqual(periodRange('month', '2024-03-10', 1), { from: '2024-02-01', to: '2024-02-29' });
  });
});

describe('goal progress', () => {
  const today = '2026-12-07';
  const exams = [
    exam('2026-12-05', [sub('math', 20, 18, 2, 'alg')]),
    exam('2026-12-06', [sub('math', 20, 10, 10, 'alg'), sub('eng', 20, 16, 4)]),
    exam('2026-11-30', [sub('math', 20, 20, 0)]),
    exam('2026-12-06', [sub('math', 20, 20, 0)], { category: 'full' }),
    exam('2026-12-06', [sub('math', 20, 20, 0)], { trackId: 'cse' }),
  ];
  const range = periodRange('week', today);

  it('counts only the goal\'s track and category, and only dates inside the period', () => {
    const r = goalPeriod(goal(), exams, range, today);
    assert.equal(r.exams, 2);
    assert.equal(r.value, 2);
    assert.equal(r.status, 'in-progress');
    assert.equal(goalPeriod(goal({ target: 2 }), exams, range, today).status, 'met');
  });

  it('measures accuracy as total correct over total attempted, not a mean of percentages', () => {
    // Overall this week: math 28/(28+12) plus eng: correct 18+10+16=44, wrong 2+10+4=16 → 73.33…%
    const r = goalPeriod(goal({ kind: 'accuracy', target: 70 }), exams, range, today);
    assert.equal(r.value, (44 * 100) / 60);
    assert.equal(r.status, 'met');
    assert.equal(goalPeriod(goal({ kind: 'accuracy', target: 80 }), exams, range, today).status, 'in-progress');
  });

  it('scopes to one subject or one topic', () => {
    const subject = goalPeriod(goal({ kind: 'accuracy', scope: 'subject', subjectId: 'eng', target: 75 }), exams, range, today);
    assert.equal(subject.value, 80);                  // 16 of 20 attempted
    assert.equal(subject.exams, 1);
    const topic = goalPeriod(goal({ kind: 'accuracy', scope: 'topic', subjectId: 'math', topicId: 'alg', target: 70 }), exams, range, today);
    assert.equal(topic.value, (28 * 100) / 40);       // 18+10 correct of 40 attempted
    assert.equal(topic.exams, 2);
  });

  it('uses score with negative marks taken off', () => {
    // Exam 1: 18 - 1 = 17 of 20. Exam 2 (two subjects): (10 - 5) + (16 - 2) = 19 of 40. Total 36 of 60 = 60%.
    const r = goalPeriod(goal({ kind: 'score', target: 60 }), exams, range, today);
    assert.equal(r.value, (36 * 100) / 60);
    assert.equal(r.status, 'met');
  });

  it('shows "no exams" instead of 0%, and "missed" only once a period is over', () => {
    const empty = goalPeriod(goal({ kind: 'accuracy', target: 50 }), [], range, today);
    assert.equal(empty.value, null);
    assert.equal(empty.status, 'no-data');
    const past = periodRange('week', today, 1);          // 28 Nov to 4 Dec: one exam (30 Nov)
    assert.equal(goalPeriod(goal(), exams, past, today).status, 'missed');
    assert.equal(goalPeriod(goal(), [], past, today).status, 'no-data');
    assert.equal(goalPeriod(goal({ target: 1 }), exams, past, today).status, 'met');
  });

  it('gives the current period and the four before it', () => {
    const p = goalProgress(goal(), exams, today);
    assert.equal(p.history.length, 4);
    assert.deepEqual(p.history.map((h) => h.range.from), ['2026-11-28', '2026-11-21', '2026-11-14', '2026-11-07']);
    assert.equal(p.history[0]!.exams, 1);
  });
});

describe('goal validation and wording', () => {
  const data = { schemaVersion: 1, trackId: 'bcs', category: 'daily', kind: 'accuracy', period: 'week', scope: 'overall', target: 75, active: true, createdAt: 1, updatedAt: 1 };
  it('accepts valid goals and rejects inconsistent ones', () => {
    assert.ok(goalSchema.safeParse(data).success);
    const bad = [
      { target: 0 }, { target: 101 }, { target: NaN }, { kind: 'exams', target: 2.5 }, { kind: 'exams', target: 1001 },
      { scope: 'subject' }, { scope: 'overall', subjectId: 's' }, { scope: 'topic', subjectId: 's' },
      { scope: 'subject', subjectId: 's', topicId: 't' }, { category: 'weekly' }, { extra: 1 },
    ];
    for (const change of bad) assert.equal(goalSchema.safeParse({ ...data, ...change }).success, false, JSON.stringify(change));
    assert.ok(goalSchema.safeParse({ ...data, kind: 'exams', target: 5, scope: 'subject', subjectId: 's' }).success);
  });
  it('describes a goal in plain words', () => {
    const names = { subject: 'Math', topic: 'Algebra' };
    assert.equal(goalSentence(goal({ target: 1 }), names), 'Take 1 exam, every week (Daily Exam)');
    assert.equal(goalSentence(goal({ kind: 'accuracy', scope: 'topic', subjectId: 's', topicId: 't', period: 'month', category: 'full', target: 75 }), names),
      'Reach 75% accuracy in Algebra, every month (Full Model Test)');
  });
});
