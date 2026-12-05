import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { authErrorMessage } from '../../src/features/auth/authErrors.ts';
import { authReducer, decideAccess, safeRedirect, type AuthState } from '../../src/features/auth/authState.ts';

const ADMIN = 'adminUid000000000000000000';
const change = (state: AuthState, uid: string | null, adminUid = ADMIN) =>
  authReducer(state, { type: 'userChanged', adminUid, user: uid === null ? null : { uid, email: 'a@b.c' } });

describe('auth state', () => {
  it('authorizes only the admin UID', () => {
    assert.equal(change({ status: 'loading' }, ADMIN).status, 'authorized');
    assert.equal(change({ status: 'loading' }, 'someoneElse').status, 'unauthorized');
  });
  it('never authorizes when no admin UID is configured', () => {
    assert.equal(change({ status: 'loading' }, '', '').status, 'unauthorized');
  });
  it('keeps the denial visible after the forced sign-out, until dismissed', () => {
    const denied = change({ status: 'signedOut' }, 'someoneElse');
    const after = change(denied, null);
    assert.equal(after.status, 'unauthorized');
    assert.equal(authReducer(after, { type: 'dismissUnauthorized' }).status, 'signedOut');
  });
  it('signs out an authorized user', () => {
    assert.equal(change({ status: 'authorized', email: 'a@b.c' }, null).status, 'signedOut');
  });
});

describe('route access', () => {
  it('opens private routes only to the authorized state', () => {
    for (const status of ['loading', 'signedOut', 'unauthorized', 'error'] as const) {
      assert.notEqual(decideAccess(status, 'private'), 'allow', status);
    }
    assert.equal(decideAccess('authorized', 'private'), 'allow');
    assert.equal(decideAccess('signedOut', 'private'), 'toLogin');
  });
  it('sends a signed-in admin away from the login page', () => {
    assert.equal(decideAccess('authorized', 'login'), 'toApp');
    assert.equal(decideAccess('signedOut', 'login'), 'allow');
  });
  it('rejects external or looping redirects', () => {
    for (const bad of [undefined, 'https://evil.test', '//evil.test', '/\\evil.test', '/login', '/login?x=1']) {
      assert.equal(safeRedirect(bad), '/');
    }
    assert.equal(safeRedirect('/exams?page=2'), '/exams?page=2');
  });
});

describe('login errors', () => {
  it('does not reveal whether the email or the password was wrong', () => {
    assert.equal(authErrorMessage({ code: 'auth/user-not-found' }), authErrorMessage({ code: 'auth/wrong-password' }));
  });
  it('falls back to a generic message', () => {
    assert.equal(authErrorMessage(new Error('internal detail')), 'Sign-in failed. Please try again.');
    assert.equal(authErrorMessage(null), 'Sign-in failed. Please try again.');
  });
});
