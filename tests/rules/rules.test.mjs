// Run with: npm run test:rules  (needs firebase-tools and Java 21+)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import { renderRules } from '../../scripts/lib/rules.mjs';

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const PROJECT = 'demo-exam-tracker';
const ADMIN = 'TestAdminUid0000000000000001';
const OTHER = 'TestOtherUid0000000000000002';
const base = `http://${HOST}/v1/projects/${PROJECT}/databases/(default)/documents`;

/** The emulator accepts unsigned tokens, which lets tests act as any UID. */
function token(uid) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  return `${part({ alg: 'none', typ: 'JWT' })}.${part({
    iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, user_id: uid,
    iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: 'password', identities: {} },
  })}.`;
}

function value(input) {
  if (typeof input === 'string') return { stringValue: input };
  if (typeof input === 'boolean') return { booleanValue: input };
  if (Number.isInteger(input)) return { integerValue: String(input) };
  if (typeof input === 'number') return { doubleValue: input };
  if (Array.isArray(input)) return { arrayValue: { values: input.map(value) } };
  return { mapValue: { fields: fields(input) } };
}
const fields = (object) => Object.fromEntries(Object.entries(object).map(([k, v]) => [k, value(v)]));

async function call(method, path, uid, data) {
  const res = await fetch(`${base}/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(uid ? { Authorization: `Bearer ${token(uid)}` } : {}) },
    body: data ? JSON.stringify({ fields: fields(data) }) : undefined,
  });
  return res.status;
}

// Test fixture only; lives in the throwaway emulator.
const exam = {
  schemaVersion: 1, trackId: 'bcs', category: 'daily', type: 'mcq', name: 'Fixture', date: '2026-01-31',
  source: 'test', totalMarks: 20, result: 'na', subjects: [{ subjectId: 's1' }],
  subjectIds: ['s1'], topicIds: [], createdAt: 1, updatedAt: 1,
};
const COLLECTIONS = ['settings', 'preparationTracks', 'subjects', 'topics', 'examDefaults', 'goals', 'exams'];

describe('firestore security rules', () => {
  before(async () => {
    assert.ok(HOST, 'Run through: npm run test:rules');
    const template = readFileSync(new URL('../../firestore.rules.template', import.meta.url), 'utf8');
    const res = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, {
      method: 'PUT',
      body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: renderRules(template, ADMIN) }] } }),
    });
    assert.equal(res.status, 200, `rules failed to load: ${await res.text()}`);
  });

  it('denies signed-out users and other UIDs everywhere', async () => {
    for (const name of COLLECTIONS) {
      for (const uid of [null, OTHER]) {
        assert.equal(await call('GET', `${name}/x`, uid), 403, `read ${name} as ${uid}`);
        assert.equal(await call('GET', name, uid), 403, `list ${name} as ${uid}`);
        assert.equal(await call('PATCH', `${name}/x`, uid, exam), 403, `write ${name} as ${uid}`);
        assert.equal(await call('DELETE', `${name}/x`, uid), 403, `delete ${name} as ${uid}`);
      }
    }
  });

  it('lets the admin create, read, update and delete a valid exam', async () => {
    assert.equal(await call('PATCH', 'exams/ok', ADMIN, exam), 200);
    assert.equal(await call('GET', 'exams/ok', ADMIN), 200);
    assert.equal(await call('PATCH', 'exams/ok', ADMIN, { ...exam, updatedAt: 2 }), 200);
    assert.equal(await call('DELETE', 'exams/ok', ADMIN), 200);
  });

  it('rejects invalid exams even from the admin', async () => {
    const invalid = {
      'unknown field': { ...exam, extra: 'x' },
      'bad track': { ...exam, trackId: 'other' },
      'bad category': { ...exam, category: 'weekly' },
      'bad date': { ...exam, date: '31-01-2026' },
      'zero marks': { ...exam, totalMarks: 0 },
      'no subjects': { ...exam, subjects: [] },
      'no subject IDs': { ...exam, subjectIds: [] },
      'negative penalty': { ...exam, scoring: { marksPerQuestion: 1, negativePerWrong: -1 } },
    };
    for (const [label, data] of Object.entries(invalid)) {
      assert.equal(await call('PATCH', 'exams/bad', ADMIN, data), 403, label);
    }
  });

  it('keeps createdAt immutable', async () => {
    assert.equal(await call('PATCH', 'exams/fixed', ADMIN, exam), 200);
    assert.equal(await call('PATCH', 'exams/fixed', ADMIN, { ...exam, createdAt: 2 }), 403);
  });

  it('validates subjects and topics and keeps their parents fixed', async () => {
    const subject = { trackId: 'bcs', name: 'Fixture', order: 0, active: true };
    const topic = { ...subject, subjectId: 'ok' };
    assert.equal(await call('PATCH', 'subjects/ok', ADMIN, subject), 200);
    assert.equal(await call('PATCH', 'topics/ok', ADMIN, topic), 200);
    assert.equal(await call('PATCH', 'subjects/ok', ADMIN, { ...subject, name: 'Renamed', active: false }), 200);
    for (const bad of [{ name: '' }, { name: 'x'.repeat(81) }, { order: -1 }, { order: 1.5 }, { active: 'yes' }, { extra: 1 }]) {
      assert.equal(await call('PATCH', 'subjects/bad', ADMIN, { ...subject, ...bad }), 403, JSON.stringify(bad));
    }
    assert.equal(await call('PATCH', 'subjects/ok', ADMIN, { ...subject, trackId: 'cse' }), 403);
    assert.equal(await call('PATCH', 'topics/ok', ADMIN, { ...topic, subjectId: 'other' }), 403);
    assert.equal(await call('DELETE', 'topics/ok', ADMIN), 200);
  });

  it('validates exam defaults', async () => {
    assert.equal(await call('PATCH', 'examDefaults/bcs_full', ADMIN, { totalMarks: 200, durationMin: 90 }), 200);
    assert.equal(await call('PATCH', 'examDefaults/cse_daily', ADMIN, { marksPerQuestion: 1.5, negativePerWrong: 0 }), 200);
    for (const bad of [{ totalMarks: 0 }, { durationMin: 1.5 }, { negativePerWrong: -1 }, { totalMarks: '200' }, { extra: 1 }]) {
      assert.equal(await call('PATCH', 'examDefaults/bcs_daily', ADMIN, bad), 403, JSON.stringify(bad));
    }
    assert.equal(await call('PATCH', 'examDefaults/bcs_weekly', ADMIN, { totalMarks: 10 }), 403);
    assert.equal(await call('DELETE', 'examDefaults/bcs_full', ADMIN), 200);
  });

  it('validates goals', async () => {
    const goal = {
      schemaVersion: 1, trackId: 'bcs', category: 'daily', kind: 'accuracy', period: 'week',
      scope: 'overall', target: 75, active: true, createdAt: 1, updatedAt: 1,
    };
    assert.equal(await call('PATCH', 'goals/g1', ADMIN, goal), 200);
    assert.equal(await call('PATCH', 'goals/g1', ADMIN, { ...goal, target: 80, updatedAt: 2 }), 200);
    assert.equal(await call('PATCH', 'goals/g2', ADMIN, { ...goal, kind: 'exams', target: 5, scope: 'subject', subjectId: 's1' }), 200);
    assert.equal(await call('PATCH', 'goals/g3', ADMIN, { ...goal, kind: 'score', scope: 'topic', subjectId: 's1', topicId: 't1' }), 200);
    const bad = [
      { target: 0 }, { target: 101 }, { target: '75' }, { kind: 'exams', target: 2.5 }, { kind: 'exams', target: 1001 },
      { kind: 'time' }, { period: 'year' }, { trackId: 'ssc' }, { category: 'weekly' }, { extra: 1 },
      { scope: 'subject' }, { scope: 'overall', subjectId: 's1' }, { scope: 'topic', subjectId: 's1' },
      { scope: 'subject', subjectId: 's1', topicId: 't1' }, { active: 'yes' },
    ];
    for (const change of bad) {
      assert.equal(await call('PATCH', 'goals/bad', ADMIN, { ...goal, ...change }), 403, JSON.stringify(change));
    }
    // createdAt cannot be rewritten.
    assert.equal(await call('PATCH', 'goals/g1', ADMIN, { ...goal, createdAt: 5 }), 403);
    for (const id of ['g1', 'g2', 'g3']) assert.equal(await call('DELETE', `goals/${id}`, ADMIN), 200);
  });

  it('allows only a valid backup status record in settings', async () => {
    const meta = { lastBackupAt: 1_700_000_000_000, lastBackupExamCount: 12 };
    assert.equal(await call('PATCH', 'settings/backup', ADMIN, meta), 200);
    assert.equal(await call('PATCH', 'settings/backup', ADMIN, { ...meta, lastBackupExamIds: ['a', 'b'] }), 200);
    assert.equal(await call('GET', 'settings/backup', ADMIN), 200);
    assert.equal(await call('GET', 'settings/app', ADMIN), 404);              // the access check still works
    const bad = [
      { extra: 1 }, { lastBackupAt: 0 }, { lastBackupAt: '1' }, { lastBackupExamCount: -1 },
      { lastBackupExamCount: 1.5 }, { lastRestoreAt: 1_700_000_100_000 }, { lastBackupExamIds: 'a' },
    ];
    for (const change of bad) {
      assert.equal(await call('PATCH', 'settings/backup', ADMIN, { ...meta, ...change }), 403, JSON.stringify(change));
    }
    assert.equal(await call('PATCH', 'settings/backup', ADMIN, { lastBackupAt: 1 }), 403);   // count missing
    assert.equal(await call('PATCH', 'settings/other', ADMIN, meta), 403);                   // no other settings record
    assert.equal(await call('DELETE', 'settings/backup', ADMIN), 200);
  });

  it('denies unknown collections and subcollections to the admin too', async () => {
    assert.equal(await call('GET', 'anything/x', ADMIN), 403);
    assert.equal(await call('GET', 'exams/ok/private/x', ADMIN), 403);
  });
});
