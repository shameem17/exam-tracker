import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseTrackId } from '../../src/config/tracks.ts';
import { parseSubject, parseTopic } from '../../src/domain/models/syllabus.ts';
import { cleanName, moveItem, nameError, nextOrder, presetSubjects, sortByOrder } from '../../src/domain/syllabus.ts';

const item = (id: string, order: number, name = id) => ({ id, order, name });

describe('names', () => {
  const siblings = [item('1', 0, 'Bangla Grammar')];
  it('rejects blank, long and duplicate names', () => {
    assert.ok(nameError('   ', siblings));
    assert.ok(nameError('x'.repeat(81), siblings));
    assert.ok(nameError('  bangla   GRAMMAR ', siblings));
  });
  it('allows an item to keep or re-case its own name', () => {
    assert.equal(nameError('BANGLA grammar', siblings, '1'), null);
    assert.equal(cleanName('  a   b '), 'a b');
  });
});

describe('ordering', () => {
  const items = [item('c', 5), item('a', 0), item('b', 2)];
  it('sorts and appends after the highest order', () => {
    assert.deepEqual(sortByOrder(items).map((i) => i.id), ['a', 'b', 'c']);
    assert.equal(nextOrder(items), 6);
    assert.equal(nextOrder([]), 0);
  });
  it('swaps neighbours, rewriting only records whose number changes', () => {
    assert.deepEqual(moveItem(items, 'c', -1), [{ id: 'c', order: 1 }]);
    assert.deepEqual(moveItem([item('a', 0), item('b', 1)], 'a', 1), [{ id: 'b', order: 0 }, { id: 'a', order: 1 }]);
  });
  it('does nothing past either end or for unknown items', () => {
    assert.deepEqual(moveItem(items, 'a', -1), []);
    assert.deepEqual(moveItem(items, 'c', 1), []);
    assert.deepEqual(moveItem(items, 'zz', 1), []);
  });
});

describe('stored documents', () => {
  const good = { trackId: 'cse', name: 'Algorithms', order: 0, active: true };
  it('accepts valid records', () => {
    assert.equal(parseSubject('s', good)?.id, 's');
    assert.equal(parseTopic('t', { ...good, subjectId: 's' })?.subjectId, 's');
  });
  it('rejects malformed records', () => {
    for (const bad of [null, {}, { ...good, trackId: 'x' }, { ...good, order: -1 }, { ...good, active: 'yes' }]) {
      assert.equal(parseSubject('s', bad), null);
    }
    assert.equal(parseTopic('t', good), null);
  });
});

describe('BCS preset and tracks', () => {
  it('is BCS only, valid, with stable unique IDs and names', () => {
    const preset = presetSubjects();
    assert.equal(preset.length, 10);
    assert.equal(new Set(preset.map((s) => s.id)).size, 10);
    for (const { id, ...data } of preset) {
      assert.ok(parseSubject(id, data));
      assert.equal(data.trackId, 'bcs');
      assert.equal(nameError(data.name, preset, id), null);
    }
    assert.deepEqual(presetSubjects(), preset);
  });
  it('falls back to BCS for an unknown track in the address', () => {
    assert.equal(parseTrackId('cse'), 'cse');
    assert.equal(parseTrackId('nope'), 'bcs');
  });
});
