import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editingSyllabus, examToForm } from '../../src/domain/examEdit.ts';
import { examExport, safeFileName } from '../../src/domain/examExport.ts';
import { checkExamForm, withDefaults } from '../../src/domain/examForm.ts';
import {
  EMPTY_QUERY, filterOptions, filterRows, hasFilters, paginate, readQuery, sortRows, toRow, writeQuery,
} from '../../src/domain/examHistory.ts';
import { examMetrics, timeAnalysis, topicRows } from '../../src/domain/examReport.ts';
import { examSchema, type Exam, type SubjectResult } from '../../src/domain/models/exam.ts';
import type { Subject } from '../../src/domain/models/syllabus.ts';

const result = (id: string, correct: number, wrong: number, extra: Partial<SubjectResult> = {}): SubjectResult => ({
  subjectId: id, subjectName: id.toUpperCase(), mcq: { totalQuestions: 10, correct, wrong },
  topicIds: [], topics: [], ...extra,
});

function exam(id: string, change: Partial<Exam> = {}): Exam {
  const subjects = change.subjects ?? [result('math', 8, 2)];
  return {
    id, schemaVersion: 1, trackId: 'bcs', category: 'daily', type: 'mcq', name: id, date: '2026-11-01',
    source: 'Live MCQ', totalMarks: 10, totalQuestions: 10, scoring: { marksPerQuestion: 1, negativePerWrong: 0.5 },
    result: 'na', createdAt: 1, updatedAt: 1, ...change, subjects,
    subjectIds: subjects.map((s) => s.subjectId), topicIds: subjects.flatMap((s) => s.topicIds),
  };
}

const rows = [
  exam('Alpha', { date: '2026-11-01', rank: 5 }),
  exam('Beta', { date: '2026-11-03', trackId: 'cse', source: 'Coaching', subjects: [result('algo', 4, 4)] }),
  exam('Gamma', { date: '2026-11-02', remark: 'rushed paper', rank: 2, subjects: [result('math', 0, 0)] }),
  exam('Essay', { date: '2026-11-04', type: 'subjective', scoring: undefined, totalQuestions: undefined,
    subjects: [result('bang', 0, 0, { mcq: undefined, written: { totalMarks: 10, obtainedMarks: 7 } })] }),
].map(toRow);
const names = (list: { exam: Exam }[]) => list.map((r) => r.exam.name);
const query = (change: Partial<typeof EMPTY_QUERY>) => ({ ...EMPTY_QUERY, ...change });

describe('history rows', () => {
  it('calculates score and accuracy, leaving accuracy empty when nothing was attempted', () => {
    assert.deepEqual([rows[0]!.totals.obtained, rows[0]!.score, rows[0]!.accuracy], [7, 70, 80]);
    assert.equal(rows[2]!.accuracy, null);
    assert.deepEqual([rows[3]!.score, rows[3]!.accuracy], [70, null]);
  });
  it('filters by each field and combines them', () => {
    assert.deepEqual(names(filterRows(rows, query({ track: 'cse' }))), ['Beta']);
    assert.deepEqual(names(filterRows(rows, query({ q: 'PAPER rushed' }))), ['Gamma']);
    assert.deepEqual(names(filterRows(rows, query({ subject: 'math', from: '2026-11-02' }))), ['Gamma']);
    assert.deepEqual(names(filterRows(rows, query({ from: '2026-11-03', to: '2026-11-03' }))), ['Beta']);
    assert.deepEqual(names(filterRows(rows, query({ source: 'Coaching', type: 'mcq', category: 'daily' }))), ['Beta']);
    assert.equal(filterRows(rows, EMPTY_QUERY).length, 4);
  });
  it('sorts with missing values last in both directions', () => {
    assert.deepEqual(names(sortRows(rows, 'date', 'desc')), ['Essay', 'Beta', 'Gamma', 'Alpha']);
    assert.deepEqual(names(sortRows(rows, 'rank', 'asc')).slice(0, 2), ['Gamma', 'Alpha']);
    assert.deepEqual(names(sortRows(rows, 'rank', 'desc')).slice(0, 2), ['Alpha', 'Gamma']);
    assert.deepEqual(names(sortRows(rows, 'accuracy', 'asc')), ['Beta', 'Alpha', 'Essay', 'Gamma']);
    assert.deepEqual(names(sortRows(rows, 'name', 'asc')), ['Alpha', 'Beta', 'Essay', 'Gamma']);
  });
  it('pages safely', () => {
    assert.deepEqual(paginate([1, 2, 3, 4, 5], 9, 2), { items: [5], page: 3, pages: 3 });
    assert.deepEqual(paginate([], 1), { items: [], page: 1, pages: 1 });
  });
  it('round-trips filters through the address and ignores bad values', () => {
    const q = query({ track: 'bcs', q: 'x y', sort: 'score', dir: 'asc', page: 3 });
    assert.deepEqual(readQuery(new URLSearchParams(writeQuery(q))), q);
    assert.deepEqual(writeQuery(EMPTY_QUERY), {});
    assert.deepEqual(readQuery(new URLSearchParams('track=zzz&page=-1&from=yesterday&sort=nope')), EMPTY_QUERY);
    assert.equal(hasFilters(query({ sort: 'name', page: 2 })), false);
  });
  it('offers only what occurs in the chosen track', () => {
    const all = rows.map((r) => r.exam);
    assert.deepEqual(filterOptions(all, 'cse'), { sources: ['Coaching'], subjects: [{ id: 'algo', label: 'ALGO' }] });
    assert.ok(filterOptions(all, '').subjects.some((s) => s.label === 'CSE: ALGO'));
  });
});

describe('report', () => {
  const scoring = { marksPerQuestion: 1, negativePerWrong: 0.5 };
  const label = (id: string) => `name-${id}`;
  it('gives a single tagged topic the subject result', () => {
    const [row] = topicRows(result('math', 8, 2, { topicIds: ['a'] }), scoring, label);
    assert.deepEqual([row!.label, row!.totals!.correct], ['name-a', 8]);
  });
  it('gives no figures to several topics without a breakdown', () => {
    assert.ok(topicRows(result('math', 8, 2, { topicIds: ['a', 'b'] }), scoring, label).every((r) => r.totals === null));
  });
  it('shows the remainder of a partial breakdown', () => {
    const subject = result('math', 8, 2, {
      topicIds: ['a', 'b'], topics: [{ topicId: 'a', topicName: 'A', mcq: { totalQuestions: 6, correct: 5, wrong: 1 } }],
    });
    const out = topicRows(subject, scoring, label);
    assert.deepEqual(out.map((r) => r.label), ['A', 'name-b', 'Unspecified']);
    assert.deepEqual([out[2]!.totals!.questions, out[2]!.totals!.correct, out[2]!.totals!.obtained], [4, 3, 2.5]);
  });
  it('analyses time only when it was recorded', () => {
    assert.equal(timeAnalysis(exam('t')).secondsPerQuestion, null);
    const t = timeAnalysis(exam('t', { durationMin: 5, timeTakenMin: 6 }));
    assert.deepEqual([t.left, t.secondsPerQuestion, t.secondsPerAttempt], [-1, 36, 36]);
  });
  it('reports attempt rate and unassigned parts', () => {
    const m = examMetrics(exam('t', { totalMarks: 25, totalQuestions: 25, subjects: [result('math', 4, 1)] }));
    assert.deepEqual([m.attemptRate, m.marksFromCorrect, m.unassignedMarks, m.unassignedQuestions], [50, 4, 15, 15]);
  });
});

describe('editing a saved exam', () => {
  const subject = (id: string, order: number, extra: Partial<Subject> = {}): Subject =>
    ({ id, order, name: `new ${id}`, trackId: 'bcs', active: true, ...extra });
  const syllabus = [subject('math', 0, { active: false }), subject('eng', 1), subject('later', 2)];
  const reopen = (saved: Exam, defaults = {}) => {
    const topics = ['a', 'b'].map((id, order) => ({ id, order, name: `renamed ${id}`, subjectId: 'math', trackId: 'bcs' as const, active: false }));
    const scoped = editingSyllabus(saved, syllabus, topics);
    const form = withDefaults(examToForm(saved, scoped.subjects), defaults);
    return checkExamForm(form, scoped.subjects, scoped.topics, { now: 99, today: '2026-12-06', createdAt: saved.createdAt });
  };
  const unchanged = (saved: Exam, defaults = {}) => {
    const check = reopen(saved, defaults);
    assert.deepEqual(check.errors, {});
    const { id: _id, ...stored } = saved;
    assert.deepEqual(check.data, examSchema.parse(JSON.parse(JSON.stringify({ ...stored, updatedAt: 99 }))));
  };

  it('saves an untouched record back identically, keeping createdAt and old names', () => {
    unchanged(exam('x', {
      createdAt: 5, rank: 3, remark: 'note', durationMin: 10, timeTakenMin: 9.5,
      subjects: [result('math', 8, 2, {
        timeTakenMin: 9, remark: 'ok', topicIds: ['a', 'b'],
        topics: [{ topicId: 'a', topicName: 'Old topic name', mcq: { totalQuestions: 4, correct: 4, wrong: 0 } }],
      })],
    }));
  });
  it('does not pull current defaults or newer subjects into an old Full Model Test', () => {
    const full = exam('f', { category: 'full', subjects: [result('eng', 5, 1), result('math', 3, 3)], totalMarks: 20, totalQuestions: 20 });
    // Stored in the order the form produces: disabled math first by its order.
    full.subjects.reverse();
    full.subjectIds.reverse();
    unchanged(full, { bcs_full: { totalMarks: 200, durationMin: 90, totalQuestions: 200 } });
  });
  it('keeps blank optional fields blank and handles written exams', () => {
    unchanged(exam('w', { type: 'subjective', scoring: undefined, totalQuestions: undefined, totalMarks: 20,
      subjects: [result('eng', 0, 0, { mcq: undefined, written: { totalMarks: 20, obtainedMarks: 12.5 } })] }));
  });
});

describe('export', () => {
  it('wraps records oldest first', () => {
    const out = examExport([rows[1]!.exam, rows[0]!.exam], new Date(Date.UTC(2026, 11, 6)));
    assert.equal(out.exportedAt, '2026-12-06T00:00:00.000Z');
    assert.deepEqual(out.exams.map((e) => e.name), ['Alpha', 'Beta']);
  });
  it('makes safe file names, keeping Bangla', () => {
    assert.equal(safeFileName('Model: Test #3 (final)'), 'Model-Test-3-final');
    assert.equal(safeFileName('বাংলা পরীক্ষা'), 'বাংলা-পরীক্ষা');
    assert.equal(safeFileName('///'), 'exam');
  });
});
