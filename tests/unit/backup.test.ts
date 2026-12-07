import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildBackup, inBatches, parseBackup, planRestore, sameContent, type BackupData } from '../../src/domain/backup/backup.ts';
import { csvCell, examsCsv, subjectResultsCsv, toCsv, topicResultsCsv } from '../../src/domain/backup/csv.ts';
import { backupStatus } from '../../src/domain/backup/status.ts';
import { examExport } from '../../src/domain/examExport.ts';
import type { Exam, SubjectResult } from '../../src/domain/models/exam.ts';
import type { Goal } from '../../src/domain/models/goal.ts';

const sub = (id: string, total: number, correct: number, wrong: number, extra: Partial<SubjectResult> = {}): SubjectResult =>
  ({ subjectId: id, subjectName: id, mcq: { totalQuestions: total, correct, wrong }, topicIds: [], topics: [], ...extra });
function exam(id: string, change: Partial<Exam> = {}, subjects: SubjectResult[] = [sub('math', 20, 14, 6)]): Exam {
  return {
    id, schemaVersion: 1, trackId: 'bcs', category: 'daily', type: 'mcq', name: id, date: '2026-11-01', source: 'Live',
    totalMarks: 20, scoring: { marksPerQuestion: 1, negativePerWrong: 0.5 }, result: 'na', createdAt: 100, updatedAt: 100,
    ...change, subjects, subjectIds: subjects.map((s) => s.subjectId), topicIds: subjects.flatMap((s) => s.topicIds),
  };
}
const goal: Goal = { id: 'g1', schemaVersion: 1, trackId: 'bcs', category: 'daily', kind: 'exams', period: 'week', scope: 'overall', target: 3, active: true, createdAt: 5, updatedAt: 5 };
const empty = (): BackupData => ({ subjects: [], topics: [], examDefaults: [], exams: [], goals: [] });
const full = (): BackupData => ({
  subjects: [{ id: 'math', trackId: 'bcs', name: 'Math', order: 0, active: true }],
  topics: [{ id: 'alg', trackId: 'bcs', subjectId: 'math', name: 'Algebra', order: 0, active: true }],
  examDefaults: [{ id: 'bcs_full', data: { totalMarks: 200, durationMin: 90 } }],
  exams: [exam('e1', {}, [sub('math', 20, 14, 6, { topicIds: ['alg'] })]), exam('e2', { name: 'বাংলা পরীক্ষা' })],
  goals: [goal],
});
const roundTrip = (data: BackupData) => parseBackup(JSON.stringify(buildBackup(data, new Date('2026-12-07T00:00:00Z'))));

describe('csv', () => {
  it('escapes, guards formulas, and keeps numbers clean', () => {
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('two\nlines'), '"two\nlines"');
    assert.equal(csvCell('=1+1'), "'=1+1");
    assert.equal(csvCell('@SUM(A1)'), "'@SUM(A1)");
    assert.equal(csvCell('-5 test'), "'-5 test");
    assert.equal(csvCell(-5), '-5');                              // numbers are not text
    assert.equal(csvCell(0.1 + 0.2), '0.3');
    assert.equal(csvCell(null), '');
    assert.equal(csvCell(NaN), '');
    assert.equal(csvCell(true), 'TRUE');
    assert.equal(toCsv(['a', 'b'], [[1, 'x']]), 'a,b\r\n1,x\r\n');
  });
  it('writes one row per exam with the app\'s own figures', () => {
    const lines = examsCsv([exam('e1')]).trim().split('\r\n');
    assert.equal(lines.length, 2);
    const header = lines[0]!.split(',');
    const row = lines[1]!.split(',');
    const at = (name: string) => row[header.indexOf(name)];
    assert.equal(at('correct'), '14');
    assert.equal(at('skipped'), '0');
    assert.equal(at('negative_marks'), '3');                      // 6 wrong x 0.5
    assert.equal(at('obtained_marks'), '11');                     // 14 - 3
    assert.equal(at('accuracy_pct'), '70');                       // 14 of 20 attempted
    assert.equal(at('score_pct'), '55');                          // 11 of 20 marks
  });
  it('leaves blanks where there is nothing to say, and keeps Bangla text', () => {
    const blank = exam('e1', { name: 'বাংলা', totalMarks: 10 }, [sub('x', 10, 0, 0)]);
    const csv = examsCsv([blank]);
    assert.ok(csv.includes('বাংলা'));
    const row = csv.trim().split('\r\n')[1]!.split(',');
    const header = csv.split('\r\n')[0]!.split(',');
    assert.equal(row[header.indexOf('accuracy_pct')], '');        // nothing attempted
    assert.equal(row[header.indexOf('rank')], '');
  });
  it('lists subject rows for every exam and topic rows only where a breakdown was entered', () => {
    const withTopics = exam('t1', {}, [sub('math', 20, 14, 6, {
      topicIds: ['alg', 'geo'], topics: [{ topicId: 'alg', topicName: 'Algebra', mcq: { totalQuestions: 10, correct: 8, wrong: 2 } }],
    })]);
    const both = [withTopics, exam('e2', {}, [sub('a', 10, 5, 5), sub('b', 10, 5, 5)])];
    assert.equal(subjectResultsCsv(both).trim().split('\r\n').length, 1 + 1 + 2);
    const topics = topicResultsCsv(both).trim().split('\r\n');
    assert.equal(topics.length, 2);                               // header + the one entered topic
    assert.ok(topics[1]!.includes('Algebra'));
    assert.ok(topics[1]!.includes(',80'));                        // 8 of 10 attempted
  });
});

describe('backup file', () => {
  it('survives a round trip unchanged', () => {
    const data = full();
    const parsed = roundTrip(data);
    assert.ok(parsed.ok);
    if (!parsed.ok) return;
    for (const name of ['subjects', 'topics', 'examDefaults', 'exams', 'goals'] as const) {
      assert.equal(parsed.backup[name].length, data[name].length, name);
    }
    assert.ok(sameContent(parsed.backup.exams.find((e) => e.id === 'e1'), data.exams.find((e) => e.id === 'e1')));
    assert.deepEqual(parsed.backup.examDefaults, data.examDefaults);
  });
  it('also reads the exam-only export from Exam History', () => {
    const parsed = parseBackup(JSON.stringify(examExport([exam('e1')], new Date())));
    assert.ok(parsed.ok);
    if (parsed.ok) { assert.equal(parsed.kind, 'exams'); assert.equal(parsed.backup.exams.length, 1); assert.equal(parsed.backup.goals.length, 0); }
  });
  it('refuses files that are not this app\'s', () => {
    const refused = (text: string) => { const r = parseBackup(text); assert.equal(r.ok, false); return r.ok ? [] : r.errors; };
    refused('not json {');
    refused('[]');
    refused(JSON.stringify({ app: 'other', kind: 'backup', schemaVersion: 1, data: {} }));
    refused(JSON.stringify({ app: 'exam-tracker', kind: 'backup', schemaVersion: 2, data: {} }));
    refused(JSON.stringify({ app: 'exam-tracker', kind: 'mystery', schemaVersion: 1 }));
    assert.match(refused(JSON.stringify({ app: 'exam-tracker', kind: 'backup', schemaVersion: 1, data: { exams: [] } })).join(' '), /"subjects" is missing/);
  });
  it('accepts nothing at all when one record is invalid', () => {
    const file = JSON.parse(JSON.stringify(buildBackup(full(), new Date())));
    file.data.exams[1].subjects[0].mcq.correct = 25;               // more correct than questions
    const r = parseBackup(JSON.stringify(file));
    assert.equal(r.ok, false);
    if (!r.ok) { assert.equal(r.errors.length, 1); assert.match(r.errors[0]!, /exams #2 \(e2\).*more than total questions/); }
  });
  it('refuses bad ids, duplicate ids, impossible dates, goals and defaults', () => {
    const base = () => JSON.parse(JSON.stringify(buildBackup(full(), new Date())));
    const errorsOf = (change: (f: ReturnType<typeof base>) => void) => {
      const f = base(); change(f); const r = parseBackup(JSON.stringify(f)); assert.equal(r.ok, false); return r.ok ? '' : r.errors.join(' | ');
    };
    assert.match(errorsOf((f) => { f.data.exams[0].id = '../users/x'; }), /invalid id/);
    assert.match(errorsOf((f) => { f.data.exams[0].id = 'a/b'; }), /invalid id/);
    assert.match(errorsOf((f) => { f.data.exams[1].id = f.data.exams[0].id; }), /appears twice/);
    assert.match(errorsOf((f) => { f.data.exams[0].date = '2026-02-30'; }), /Not a real date/);
    assert.match(errorsOf((f) => { f.data.goals[0].target = 500; f.data.goals[0].kind = 'accuracy'; }), /cannot exceed 100/);
    assert.match(errorsOf((f) => { f.data.examDefaults[0].id = 'bcs_other'; }), /invalid id/);
    assert.match(errorsOf((f) => { f.data.examDefaults[0].totalMarks = -1; }), /examDefaults #1/);
    assert.match(errorsOf((f) => { f.data.topics[0].name = ''; }), /not a valid topic/);
  });
  it('refuses too many records and reports at most 20 problems', () => {
    const big = { app: 'exam-tracker', kind: 'backup', schemaVersion: 1, data: { subjects: [], topics: [], examDefaults: [], goals: [], exams: new Array(20_001).fill({}) } };
    const r = parseBackup(JSON.stringify(big));
    assert.equal(r.ok, false);
    const many = { ...big, data: { ...big.data, exams: new Array(50).fill({ id: 'x' }).map((e, i) => ({ id: `e${i}` })) } };
    const r2 = parseBackup(JSON.stringify(many));
    assert.equal(r2.ok, false);
    if (!r2.ok) assert.equal(r2.errors.length, 21);                // 20 shown plus "and 30 more"
  });
  it('drops unknown fields rather than storing them', () => {
    const file = JSON.parse(JSON.stringify(buildBackup(full(), new Date())));
    file.data.exams[0].isAdmin = true;
    const r = parseBackup(JSON.stringify(file));
    assert.ok(r.ok);
    if (r.ok) assert.equal('isAdmin' in r.backup.exams[0]!, false);
  });
});

describe('restore plan', () => {
  it('adds what is missing and never touches the rest in "add" mode', () => {
    const file = full();
    const existing: BackupData = { ...empty(), exams: [exam('e1', {}, [sub('math', 20, 14, 6, { topicIds: ['alg'] })]), exam('e2', { name: 'edited here' })], subjects: file.subjects };
    const plan = planRestore(file, existing, 'add');
    assert.equal(plan.collections.exams.same, 1);
    assert.equal(plan.collections.exams.differs, 1);                // e2 was renamed in the database
    assert.equal(plan.collections.exams.added, 0);
    assert.equal(plan.collections.subjects.same, 1);
    assert.deepEqual(plan.writes.map((w) => `${w.collection}/${w.id}`).sort(), ['examDefaults/bcs_full', 'goals/g1', 'topics/alg']);
    assert.ok(plan.warnings.some((w) => /already exist with different content/.test(w)));
    assert.deepEqual(plan.blockers, []);
  });
  it('replaces differing records only in "replace" mode, keeps createdAt, and skips locked fields', () => {
    const file = full();
    file.exams[1] = exam('e2', { name: 'from backup', createdAt: 1, updatedAt: 50 });
    const existing: BackupData = {
      ...file,
      exams: [file.exams[0]!, exam('e2', { name: 'edited here', createdAt: 100, updatedAt: 200 })],
      subjects: [{ id: 'math', trackId: 'cse', name: 'Math', order: 0, active: true }],   // track differs: locked
    };
    const plan = planRestore(file, existing, 'replace');
    const e2 = plan.writes.find((w) => w.id === 'e2')!;
    assert.equal(e2.data.name, 'from backup');
    assert.equal(e2.data.createdAt, 100);                           // the database requires this to stay
    assert.equal('id' in e2.data, false);
    assert.equal(plan.collections.exams.newerInDatabase, 1);
    assert.ok(plan.warnings.some((w) => /edited after this backup/.test(w)));
    assert.equal(plan.collections.subjects.locked, 1);
    assert.ok(!plan.writes.some((w) => w.collection === 'subjects'));
  });
  it('is finished after one run: planning again changes nothing', () => {
    const file = full();
    const first = planRestore(file, empty(), 'add');
    assert.equal(first.writes.length, 6);
    const second = planRestore(file, file, 'add');
    assert.equal(second.writes.length, 0);
    assert.ok(COLLECTIONS_ALL_SAME(second));
  });
  it('blocks topics without a subject and warns about dangling references', () => {
    const file: BackupData = { ...empty(), topics: [{ id: 't', trackId: 'bcs', subjectId: 'gone', name: 'Orphan', order: 0, active: true }] };
    assert.equal(planRestore(file, empty(), 'add').blockers.length, 1);
    assert.equal(planRestore(file, { ...empty(), subjects: [{ id: 'gone', trackId: 'bcs', name: 'S', order: 0, active: true }] }, 'add').blockers.length, 0);
    const other = { ...empty(), subjects: [{ id: 'gone', trackId: 'cse' as const, name: 'S', order: 0, active: true }] };
    assert.equal(planRestore(file, other, 'add').blockers.length, 1);   // wrong track
    const exams: BackupData = { ...empty(), exams: [exam('e1')], goals: [{ ...goal, scope: 'subject', subjectId: 'nope' }] };
    const w = planRestore(exams, empty(), 'add').warnings.join(' ');
    assert.match(w, /exam\(s\) mention subjects/);
    assert.match(w, /goal\(s\) point to/);
  });
  it('writes parents first and stays under the batch limit', () => {
    const writes = [
      ...Array.from({ length: 450 }, (_, i) => ({ collection: 'exams' as const, id: `e${i}`, data: {} })),
      ...Array.from({ length: 500 }, (_, i) => ({ collection: 'subjects' as const, id: `s${i}`, data: {} })),
    ];
    const groups = inBatches(writes);
    assert.deepEqual(groups.map((g) => g.length), [400, 400, 150]);
    assert.equal(groups[0]![0]!.collection, 'subjects');
    assert.equal(groups.flat().length, 950);
    assert.ok(groups.every((g) => g.length <= 500));
  });
});

function COLLECTIONS_ALL_SAME(plan: ReturnType<typeof planRestore>) {
  return Object.values(plan.collections).every((c) => c.added === 0 && c.differs === 0 && c.locked === 0);
}

describe('backup status', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  it('says what it knows and nothing more', () => {
    assert.equal(backupStatus(null, [], now).state, 'empty');
    assert.equal(backupStatus(null, [], now).due, false);
    const never = backupStatus(null, [{ id: 'x', updatedAt: 1 }], now);
    assert.deepEqual([never.state, never.due, never.changedExams], ['never', true, 1]);
    const meta = { lastBackupAt: 90 * DAY, lastBackupExamCount: 2 };
    const current = backupStatus(meta, [{ id: 'a', updatedAt: 80 * DAY }], now);
    assert.deepEqual([current.state, current.due, current.daysSince], ['current', false, 10]);
    const recent = backupStatus(meta, [{ id: 'a', updatedAt: 95 * DAY }], now);
    assert.deepEqual([recent.state, recent.due, recent.changedExams], ['changed', false, 1]);   // changed, but under 14 days
    const stale = backupStatus({ lastBackupAt: 80 * DAY, lastBackupExamCount: 2 }, [{ id: 'a', updatedAt: 85 * DAY }, { id: 'b', updatedAt: 1 }], now);
    assert.deepEqual([stale.state, stale.due, stale.changedExams], ['changed', true, 1]);
  });
  it('notices an exam restored later with an old edit time', () => {
    const meta = { lastBackupAt: 90 * DAY, lastBackupExamCount: 1, lastBackupExamIds: ['a'] };
    const s = backupStatus(meta, [{ id: 'a', updatedAt: 10 * DAY }, { id: 'restored', updatedAt: 10 * DAY }], now);
    assert.deepEqual([s.state, s.changedExams], ['changed', 1]);
    assert.equal(backupStatus(meta, [{ id: 'a', updatedAt: 10 * DAY }], now).state, 'current');
    // Without the id list (a very large collection), only edit times can be used.
    const noIds = backupStatus({ lastBackupAt: 90 * DAY, lastBackupExamCount: 1 }, [{ id: 'a', updatedAt: 10 * DAY }, { id: 'r', updatedAt: 10 * DAY }], now);
    assert.equal(noIds.state, 'current');
  });
});
