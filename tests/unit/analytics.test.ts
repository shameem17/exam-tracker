import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bandOf } from '../../src/config/analytics.ts';
import { needsAttention } from '../../src/domain/analytics/insights.ts';
import {
  examObservations, inRange, inScope, subjectGroups, topicGroups, type Scope,
} from '../../src/domain/analytics/observations.ts';
import { spread, weaknessReport } from '../../src/domain/analytics/weakness.ts';
import { compare, groupStats, mostWrong, previousRange, ranking, summarize } from '../../src/domain/analytics/summary.ts';
import type { Exam, SubjectResult } from '../../src/domain/models/exam.ts';

const ALL = { from: '', to: '' };
const sub = (id: string, total: number, correct: number, wrong: number, extra: Partial<SubjectResult> = {}): SubjectResult =>
  ({ subjectId: id, subjectName: id, mcq: { totalQuestions: total, correct, wrong }, topicIds: [], topics: [], ...extra });
let n = 0;
function exam(day: number, subjects: SubjectResult[], change: Partial<Exam> = {}): Exam {
  const total = subjects.reduce((s, r) => s + (r.mcq?.totalQuestions ?? r.written!.totalMarks), 0);
  n += 1;
  return {
    id: `e${n}`, schemaVersion: 1, trackId: 'bcs', category: 'daily', type: 'mcq', name: `E${n}`,
    date: `2026-11-${String(day).padStart(2, '0')}`, source: '', totalMarks: total,
    scoring: { marksPerQuestion: 1, negativePerWrong: 0.5 }, result: 'na', createdAt: n, updatedAt: n, ...change,
    subjects, subjectIds: subjects.map((s) => s.subjectId), topicIds: subjects.flatMap((s) => s.topicIds),
  };
}
const scope: Scope = { track: 'bcs', category: 'daily', type: '', source: '' };

describe('scoping', () => {
  const exams = [
    exam(3, [sub('math', 10, 5, 0)]), exam(1, [sub('math', 10, 5, 0)]),
    exam(2, [sub('math', 10, 10, 0)], { category: 'full' }),
    exam(2, [sub('math', 10, 10, 0)], { trackId: 'cse' }),
    exam(2, [sub('math', 10, 10, 0)], { source: 'App' }),
  ];
  it('never mixes tracks or categories, and sorts oldest first', () => {
    assert.deepEqual(inScope(exams, scope).map((e) => e.date.slice(-2)), ['01', '02', '03']);
    assert.equal(inScope(exams, { ...scope, category: 'full' }).length, 1);
    assert.equal(inScope(exams, { ...scope, track: 'cse' }).length, 1);
    assert.equal(inScope(exams, { ...scope, source: 'App' }).length, 1);
    assert.equal(inScope(exams, { ...scope, type: 'subjective' }).length, 0);
  });
});

describe('summary', () => {
  // 10 questions: 10 right. 90 questions: 45 right, 45 wrong.
  const list = examObservations([exam(1, [sub('a', 10, 10, 0)]), exam(2, [sub('a', 90, 45, 45)])]);
  const s = summarize(list);
  it('weights accuracy by questions instead of averaging percentages', () => {
    assert.equal(s.accuracy, 55);
    assert.notEqual(s.accuracy, (100 + 50) / 2);
  });
  it('keeps average exam score apart from aggregate score', () => {
    assert.equal(s.averageScore, (100 + 25) / 2);
    assert.equal(s.aggregateScore, 32.5);
    assert.equal(s.unequalTotals, true);
    assert.deepEqual([s.averageObtained, s.averageOutOf], [16.25, 50]);
  });
  it('totals counts and rates', () => {
    assert.deepEqual([s.totals.questions, s.totals.correct, s.totals.wrong, s.totals.skipped, s.totals.negative], [100, 55, 45, 0, 22.5]);
    assert.deepEqual([s.wrongRate, s.skipRate], [45, 0]);
    assert.deepEqual([s.best!.score, s.worst!.score], [100, 25]);
  });
  it('says nothing when there is nothing', () => {
    const empty = summarize([]);
    assert.deepEqual([empty.count, empty.accuracy, empty.averageScore, empty.aggregateScore, empty.best], [0, null, null, null, null]);
    assert.equal(summarize(list.slice(0, 1)).worst, null);
  });
  it('measures a whole exam against its full marks and a subject against its own', () => {
    const partial = exam(1, [sub('a', 10, 8, 0)], { totalMarks: 20 });
    assert.equal(summarize(examObservations([partial])).aggregateScore, 40);
    assert.equal(summarize(subjectGroups([partial])[0]!.observations).aggregateScore, 80);
  });
});

describe('change over time', () => {
  const series = (scores: number[]) => examObservations(scores.map((c, i) => exam(i + 1, [sub('a', 10, c, 0)])));
  it('needs three exams on each side', () => {
    assert.equal(compare(series([1, 2, 3, 4, 5, 6, 7]), ALL).status, 'insufficient');
    assert.equal(compare(series([1, 2, 3, 4, 5, 6, 7, 8]), ALL).status, 'ok');
  });
  it('compares the last five with the five before and applies the 5 point threshold', () => {
    const up = compare(series([0, 0, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6]), ALL);
    assert.ok(up.status === 'ok');
    assert.deepEqual([up.previous.count, up.current.count, up.direction], [5, 5, 'improving']);
    const steady = compare(series([5, 5, 5, 5, 5, 5, 5, 5, 5, 6]), ALL);
    assert.ok(steady.status === 'ok' && steady.direction === 'steady');
    const down = compare(series([9, 9, 9, 2, 2, 2, 2, 2]), ALL);
    assert.ok(down.status === 'ok' && down.direction === 'declining');
  });
  it('compares a date range with the equal period before it', () => {
    assert.deepEqual(previousRange({ from: '2026-11-11', to: '2026-11-20' }), { from: '2026-11-01', to: '2026-11-10' });
    assert.deepEqual(previousRange({ from: '2026-03-01', to: '2026-03-01' }), { from: '2026-02-28', to: '2026-02-28' });
    const result = compare(series([2, 2, 2, 8, 8, 8]), { from: '2026-11-04', to: '2026-11-06' });
    assert.ok(result.status === 'ok');
    assert.deepEqual([Math.round(result.scoreDelta!), result.direction], [60, 'improving']);
  });
});

describe('subjects and ranking', () => {
  const day = (d: number) => exam(d, [sub('strong', 10, 9, 1), sub('weak', 10, 3, 5), sub('thin', 2, 0, 2)]);
  const stats = groupStats(subjectGroups([day(1), day(2), day(3)]), ALL);
  it('ranks by accuracy only with enough evidence', () => {
    const r = ranking(stats, { exams: 3, attempted: 20 });
    assert.deepEqual([r.basis, r.strongest!.group.name, r.weakest!.group.name], ['accuracy', 'strong', 'weak']);
    assert.ok(!r.qualified.some((s) => s.group.name === 'thin'), 'six attempts is not enough');
  });
  it('names nothing without two qualifying subjects that differ', () => {
    assert.equal(ranking(stats, { exams: 4, attempted: 1 }).weakest, null);
    assert.equal(ranking(stats.filter((s) => s.group.name === 'strong'), { exams: 3, attempted: 1 }).strongest, null);
  });
  it('ranks written papers by score', () => {
    const written = (id: string, got: number) => sub(id, 0, 0, 0, { mcq: undefined, written: { totalMarks: 10, obtainedMarks: got } });
    const e = [1, 2, 3].map((d) => exam(d, [written('x', 8), written('y', 4)], { type: 'subjective', scoring: undefined }));
    const r = ranking(groupStats(subjectGroups(e), ALL), { exams: 3, attempted: 30 });
    assert.deepEqual([r.basis, r.strongest!.group.name, r.weakest!.group.name], ['score', 'x', 'y']);
  });
  it('uses the latest name after a rename', () => {
    const renamed = [exam(1, [sub('a', 1, 1, 0, { subjectName: 'Old' })]), exam(2, [sub('a', 1, 1, 0, { subjectName: 'New' })])];
    assert.deepEqual(subjectGroups(renamed).map((g) => [g.name, g.observations.length]), [['New', 2]]);
  });
  it('leaves out subjects with nothing in the chosen dates', () => {
    assert.equal(groupStats(subjectGroups([day(1)]), { from: '2026-12-01', to: '' }).length, 0);
    assert.equal(inRange(examObservations([day(1)]), { from: '', to: '2026-11-01' }).length, 1);
  });
  it('states evidence with every insight and none without data', () => {
    const many = [1, 2, 3, 4].map(day);
    const insights = needsAttention(groupStats(subjectGroups(many), ALL));
    assert.ok(insights.length >= 2);
    assert.ok(insights.every((i) => /\d+ exams/.test(i.evidence)));
    assert.match(insights[0]!.text, /^weak has your lowest accuracy: 37\.5%\.$/);
    assert.deepEqual(needsAttention(groupStats(subjectGroups([day(1)]), ALL)), []);
  });
});

describe('topics', () => {
  const tagged = exam(1, [sub('m', 10, 6, 2, { topicIds: ['solo'] })]);
  const several = exam(2, [sub('m', 10, 6, 2, { topicIds: ['a', 'b'] })]);
  const broken = exam(3, [sub('m', 10, 6, 2, {
    topicIds: ['a', 'b'], topics: [{ topicId: 'a', topicName: 'A', mcq: { totalQuestions: 4, correct: 1, wrong: 3 - 1 } }],
  })]);
  const groups = topicGroups([tagged, several, broken], (id) => id.toUpperCase());
  it('only attributes what the record supports', () => {
    assert.deepEqual(groups.map((g) => [g.name, g.observations.length]), [['A', 1], ['SOLO', 1]]);
    assert.equal(summarize(groups[1]!.observations).accuracy, 75);
  });
  it('lists the most often wrong first', () => {
    assert.deepEqual(mostWrong(groupStats(groups, ALL)).map((s) => s.group.name), ['A', 'SOLO']);
  });
});

describe('bands', () => {
  it('uses the agreed boundaries', () => {
    assert.deepEqual([90, 89.99, 80, 79.99, 60, 59.99, -5].map((v) => bandOf(v)!.id),
      ['excellent', 'good', 'good', 'fair', 'fair', 'low', 'low']);
    assert.equal(bandOf(null), null);
  });
});

import { lastDays } from '../../src/domain/analytics/summary.ts';
import { DEFAULT_ANALYTICS, readAnalyticsQuery, subjectAnalyticsPath, writeAnalyticsQuery } from '../../src/domain/analytics/query.ts';

describe('analytics address', () => {
  it('round-trips and ignores bad values', () => {
    const q = { ...DEFAULT_ANALYTICS, track: 'cse' as const, category: 'full' as const, from: '2026-11-01' };
    assert.deepEqual(readAnalyticsQuery(new URLSearchParams(writeAnalyticsQuery(q))), q);
    assert.deepEqual(readAnalyticsQuery(new URLSearchParams('track=x&category=y&from=soon&type=z')), DEFAULT_ANALYTICS);
    assert.equal(readAnalyticsQuery(new URLSearchParams('track=cse'), 'bcs').track, 'bcs');
  });
  it('builds a subject link that keeps the scope', () => {
    assert.equal(subjectAnalyticsPath('/analytics/subject', 'a b', { ...DEFAULT_ANALYTICS, category: 'full' }),
      '/analytics/subject/a%20b?category=full&track=bcs');
  });
  it('counts back inclusive days', () => {
    assert.deepEqual(lastDays('2026-03-01', 30), { from: '2026-01-31', to: '2026-03-01' });
    assert.deepEqual(lastDays('2026-03-01', 1), { from: '2026-03-01', to: '2026-03-01' });
  });
});

import {
  answerDistribution, calendar, categoryComparison, cellValue, dailyAggregates, monthlyTrend,
  performanceSeries, stackedCounts, topicBars,
} from '../../src/domain/analytics/charts.ts';

describe('chart data', () => {
  const make = (day: number, correct: number, wrong: number, total = 10, month = 11) =>
    exam(day, [sub('a', total, correct, wrong)], { date: `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`, totalMarks: total });

  it('keeps one point per exam, even on the same day', () => {
    const points = performanceSeries(examObservations([make(1, 5, 0), make(1, 10, 0)]));
    assert.deepEqual(points.map((p) => [p.index, p.score, p.accuracy]), [[0, 50, 100], [1, 100, 100]]);
  });
  it('leaves written papers out of the stacked chart and gives them no accuracy', () => {
    const written = exam(1, [sub('w', 0, 0, 0, { mcq: undefined, written: { totalMarks: 10, obtainedMarks: 6 } })], { type: 'subjective', scoring: undefined });
    assert.deepEqual(stackedCounts(groupStats(subjectGroups([written]), ALL)), []);
    assert.equal(performanceSeries(examObservations([written]))[0]!.accuracy, null);
  });
  it('distributes answers and drops empty slices', () => {
    const t = summarize(examObservations([make(1, 6, 2)])).totals;
    assert.deepEqual(answerDistribution(t)!.map((s) => [s.key, s.value, s.share]), [['correct', 6, 60], ['wrong', 2, 20], ['skipped', 2, 20]]);
    assert.deepEqual(answerDistribution(summarize(examObservations([make(1, 10, 0)])).totals)!.map((s) => s.key), ['correct']);
    assert.equal(answerDistribution(summarize([]).totals), null);
  });
  it('plots only topics with enough evidence', () => {
    const e = [1, 2, 3].map((d) => exam(d, [sub('m', 10, 8, 2, { topicIds: ['t'] })]));
    const few = topicBars(groupStats(topicGroups(e.slice(0, 2), (id) => id), ALL));
    assert.deepEqual(few.items, []);
    // 3 exams x 10 attempted = 30 >= 20
    const enough = topicBars(groupStats(topicGroups(e, (id) => id), ALL));
    assert.deepEqual(enough.items.map((t) => [t.name, t.attempts, t.value]), [['t', 3, 80]]);
  });
  it('compares categories without adding them together', () => {
    const exams = [exam(1, [sub('a', 10, 5, 5)]), exam(2, [sub('a', 10, 10, 0)], { category: 'full' }), exam(3, [sub('a', 10, 10, 0)], { trackId: 'cse' })];
    const bars = categoryComparison(exams, { track: 'bcs', type: '', source: '' }, ALL);
    assert.deepEqual(bars.map((b) => [b.category, b.exams, b.accuracy]), [['daily', 1, 50], ['combined', 0, null], ['full', 1, 100]]);
  });
  it('builds monthly aggregates and shows empty months as gaps', () => {
    const list = examObservations([make(5, 5, 5, 10, 9), make(6, 9, 1, 30, 9), make(3, 10, 0, 10, 12)]);
    const months = monthlyTrend(list);
    assert.deepEqual(months.map((m) => [m.month, m.exams]), [['2026-09', 2], ['2026-10', 0], ['2026-11', 0], ['2026-12', 1]]);
    // Sept: 2.5 + 8.5 = 11 marks of 40; accuracy 14/20. Not the mean of the two exams.
    assert.equal(months[0]!.score, 27.5);
    assert.equal(months[0]!.accuracy, 70);
    assert.deepEqual([months[1]!.score, months[1]!.accuracy], [null, null]);
    assert.deepEqual(monthlyTrend([]), []);
  });
});

describe('heatmap', () => {
  const day = (d: number, correct: number, wrong: number, total: number) =>
    exam(d, [sub('a', total, correct, wrong)], { totalMarks: total });
  const days = dailyAggregates(examObservations([day(5, 10, 0, 10), day(5, 0, 30, 30), day(6, 2, 2, 10)]));
  it('aggregates a day by total over total, not by averaging exams', () => {
    const d = days.get('2026-11-05')!;
    assert.equal(d.exams.length, 2);
    // marks: 10 + (-15) = -5 of 40; accuracy 10 of 40 attempted
    assert.deepEqual([d.score, d.accuracy], [-12.5, 25]);
    assert.deepEqual([cellValue(d, 'activity'), cellValue(d, 'performance'), cellValue(d, 'accuracy')], [2, -12.5, 25]);
  });
  it('gives days without exams, or without questions, no value', () => {
    assert.equal(cellValue(days.get('2026-11-07'), 'activity'), null);
    const written = exam(8, [sub('w', 0, 0, 0, { mcq: undefined, written: { totalMarks: 10, obtainedMarks: 7 } })], { type: 'subjective', scoring: undefined });
    const d = dailyAggregates(examObservations([written])).get('2026-11-08');
    assert.deepEqual([cellValue(d, 'performance'), cellValue(d, 'accuracy'), cellValue(d, 'activity')], [70, null, 1]);
  });
  it('lays days out in whole weeks starting Saturday', () => {
    // 2026-11-05 is a Thursday. Weeks start on Saturday (2026-10-31).
    const cal = calendar({ from: '2026-11-05', to: '2026-11-12' }, '2026-12-01', 6);
    assert.equal(cal.weeks.length, 2);
    assert.deepEqual(cal.weeks[0], [null, null, null, null, null, '2026-11-05', '2026-11-06']);
    assert.deepEqual(cal.weeks[1]!.filter(Boolean).length, 6);
    assert.ok(cal.weeks.every((w) => w.length === 7));
    assert.deepEqual(cal.weeks.flat().filter(Boolean).length, 8);
  });
  it('defaults to the last 26 weeks and caps very long ranges', () => {
    const def = calendar({ from: '', to: '' }, '2026-12-06', 6);
    assert.equal(def.end, '2026-12-06');
    assert.ok(def.weeks.flat().filter(Boolean).length === 182 && !def.capped);
    const long = calendar({ from: '2020-01-01', to: '2026-12-06' }, '2026-12-06', 6);
    assert.ok(long.capped && long.weeks.flat().filter(Boolean).length === 371);
    assert.equal(calendar({ from: '2026-12-10', to: '2026-12-01' }, '2026-12-06', 6).end, '2026-12-06');
  });
});

describe('weakness detection', () => {
  const MIN = { exams: 3, attempted: 30 };
  const run = (exams: Exam[], today = '2026-11-30') =>
    weaknessReport(groupStats(subjectGroups(inScope(exams, scope)), ALL), MIN, ALL, today);
  const names = (items: { stat: { group: { name: string } } }[]) => items.map((i) => i.stat.group.name);

  it('flags low and inconsistent results, keeps strong ones apart, and sets thin data aside', () => {
    const report = run([
      exam(1, [sub('algebra', 20, 14, 6), sub('grammar', 20, 18, 2)]),
      exam(2, [sub('algebra', 20, 12, 8), sub('grammar', 20, 18, 2)]),
      exam(3, [sub('algebra', 20, 8, 12), sub('grammar', 20, 17, 3)]),
      exam(4, [sub('algebra', 20, 6, 12), sub('grammar', 20, 18, 2), sub('rare', 20, 1, 19)]),
    ]);
    assert.equal(report.basis, 'accuracy');
    assert.deepEqual(names(report.weak), ['algebra']);
    assert.deepEqual(names(report.fine), ['grammar']);
    assert.deepEqual(names(report.insufficient.map((stat) => ({ stat }))), ['rare']);
    const algebra = report.weak[0]!;
    assert.equal(algebra.value, (40 * 100) / 78);                 // 40 correct of 78 attempted
    // Scores 55, 40, 10 and 0 spread far more than 15 points; skipped share is only 2 of 80.
    assert.deepEqual(algebra.flags.map((f) => f.id), ['low', 'inconsistent']);
    assert.equal(report.fine[0]!.flags.length, 0);
  });

  it('flags a high skip share but does not call 60% accuracy low', () => {
    // 10 correct, 5 wrong, 5 skipped per exam: accuracy 66.7%, skipped 25%.
    const report = run([1, 2, 3].map((d) => exam(d, [sub('law', 20, 10, 5)])));
    assert.equal(report.weak.length, 1);
    assert.deepEqual(report.weak[0]!.flags.map((f) => f.id), ['skips']);
    // Exactly 20% skipped counts (16 answered of 20, all right), so it is flagged; 17 answered is not.
    assert.deepEqual(run([1, 2, 3].map((d) => exam(d, [sub('law', 20, 16, 0)]))).weak[0]!.flags.map((f) => f.id), ['skips']);
    assert.equal(run([1, 2, 3].map((d) => exam(d, [sub('law', 20, 17, 0)]))).weak.length, 0);
  });

  it('flags a decline only with enough exams on both sides', () => {
    const good = [1, 2, 3].map((d) => exam(d, [sub('hist', 20, 18, 2)]));
    const bad = [4, 5, 6, 7, 8].map((d) => exam(d, [sub('hist', 20, 10, 2)]));
    assert.ok(run([...good, ...bad]).weak[0]!.flags.some((f) => f.id === 'declining'));
    assert.ok(!run([...good, ...bad.slice(0, 3)]).weak.some((w) => w.flags.some((f) => f.id === 'declining')));
  });

  it('notes stale practice and ranks by flag count, then by value', () => {
    const report = run([1, 2, 3].map((d) => exam(d, [sub('a', 20, 6, 10), sub('b', 20, 10, 10)])), '2026-11-30');
    assert.deepEqual(names(report.weak), ['a', 'b']);           // both low; a is lower
    assert.equal(report.weak[0]!.daysSince, 27);
    assert.ok(report.weak[0]!.stale);
    assert.ok(!run([1, 2, 3].map((d) => exam(d, [sub('a', 20, 6, 10)])), '2026-11-10').weak[0]!.stale);
  });

  it('standard deviation needs two values', () => {
    assert.equal(spread([50]), null);
    assert.equal(spread([40, 60]), 10);
  });
});
