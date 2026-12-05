import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATEGORY_IDS } from '../../src/config/categories.ts';
import { STARTING_DEFAULTS } from '../../src/config/examDefaults.ts';
import { TRACK_IDS } from '../../src/config/tracks.ts';
import {
  applyDefaults, conflictingFields, defaultsId, defaultsWarnings, effectiveDefaults,
  parseFieldValues, toFieldValues,
} from '../../src/domain/examDefaults.ts';
import { parseExamDefaults, type DefaultField } from '../../src/domain/models/examDefaults.ts';

const blank = toFieldValues({});

describe('starting and saved defaults', () => {
  it('pre-fills only the BCS Full Model Test', () => {
    for (const track of TRACK_IDS) {
      for (const category of CATEGORY_IDS) {
        const id = defaultsId(track, category);
        assert.deepEqual(effectiveDefaults(id, {}), id === 'bcs_full' ? { totalMarks: 200, durationMin: 90 } : {});
      }
    }
    for (const value of Object.values(STARTING_DEFAULTS)) assert.ok(parseExamDefaults(value));
  });
  it('lets a saved record replace the starting values, including cleared fields', () => {
    assert.deepEqual(effectiveDefaults('bcs_full', { bcs_full: { durationMin: 120 } }), { durationMin: 120 });
    assert.deepEqual(effectiveDefaults('bcs_full', { bcs_full: {} }), {});
  });
  it('rejects malformed stored values', () => {
    for (const bad of [null, { totalMarks: '200' }, { durationMin: 1.5 }, { negativePerWrong: -0.5 }]) {
      assert.equal(parseExamDefaults(bad), null);
    }
  });
});

describe('typed values', () => {
  it('leaves blank fields out but keeps an explicit zero penalty', () => {
    assert.deepEqual(parseFieldValues(blank), { ok: true, data: {} });
    assert.deepEqual(parseFieldValues({ ...blank, negativePerWrong: '0' }), { ok: true, data: { negativePerWrong: 0 } });
  });
  it('accepts decimals where they make sense', () => {
    assert.deepEqual(parseFieldValues({ ...blank, marksPerQuestion: ' 1.25 ', negativePerWrong: '.5' }),
      { ok: true, data: { marksPerQuestion: 1.25, negativePerWrong: 0.5 } });
  });
  it('refuses negative, non-numeric, fractional counts and zero totals', () => {
    for (const [key, text] of [['totalMarks', '0'], ['totalMarks', '-5'], ['totalMarks', '1e3'],
      ['durationMin', '1.5'], ['totalQuestions', 'ten'], ['negativePerWrong', '-0.5']] as [DefaultField, string][]) {
      assert.equal(parseFieldValues({ ...blank, [key]: text }).ok, false, `${key}=${text}`);
    }
  });
  it('warns about inconsistent marks without blocking', () => {
    assert.equal(defaultsWarnings({ totalMarks: 200, totalQuestions: 200, marksPerQuestion: 1 }).length, 0);
    assert.equal(defaultsWarnings({ totalMarks: 200, totalQuestions: 100, marksPerQuestion: 1 }).length, 1);
    assert.equal(defaultsWarnings({ marksPerQuestion: 1, negativePerWrong: 2 }).length, 1);
    assert.equal(defaultsWarnings({ totalMarks: 0.3, totalQuestions: 3, marksPerQuestion: 0.1 }).length, 0);
  });
});

describe('applying defaults to an exam form', () => {
  const typed = { ...blank, totalMarks: '150' };
  const touched = new Set<DefaultField>(['totalMarks']);
  it('never overwrites a typed value', () => {
    const next = applyDefaults(typed, touched, { totalMarks: 200, durationMin: 90 });
    assert.equal(next.totalMarks, '150');
    assert.equal(next.durationMin, '90');
  });
  it('clears untouched fields that have no new default', () => {
    assert.equal(applyDefaults({ ...blank, durationMin: '90' }, new Set(), {}).durationMin, '');
  });
  it('reports only real conflicts', () => {
    assert.deepEqual(conflictingFields(typed, touched, { totalMarks: 200 }), ['totalMarks']);
    assert.deepEqual(conflictingFields(typed, touched, { totalMarks: 150 }), []);
    assert.deepEqual(conflictingFields(typed, touched, {}), []);
  });
});
