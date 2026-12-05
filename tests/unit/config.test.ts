import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
// @ts-expect-error plain JS helper without types
import { parseEnv } from '../../scripts/lib/env.mjs';
// @ts-expect-error plain JS helper without types
import { renderRules } from '../../scripts/lib/rules.mjs';
import { readEnv } from '../../src/config/readEnv.ts';

const template = readFileSync(new URL('../../firestore.rules.template', import.meta.url), 'utf8');
const UID = 'AbC123xyz456AbC123xyz456Ab12';

describe('environment', () => {
  it('lists every missing value', () => {
    const result = readEnv({ VITE_FIREBASE_API_KEY: 'k', VITE_ADMIN_UID: '   ' });
    assert.equal(result.ok, false);
    if (!result.ok) assert.ok(result.missing.includes('VITE_ADMIN_UID'));
  });
  it('parses env files with comments, quotes and CRLF', () => {
    assert.deepEqual(parseEnv('# c\r\nA="1"\r\nB = two \r\n'), { A: '1', B: 'two' });
  });
});

describe('rules builder', () => {
  it('inserts the UID everywhere', () => {
    const rules = renderRules(template, UID);
    assert.ok(rules.includes(`request.auth.uid == '${UID}'`));
    assert.ok(!rules.includes('__ADMIN_UID__'));
  });
  it('refuses missing or injected UIDs', () => {
    for (const bad of ['', undefined, '__ADMIN_UID__', "x' || true || '", 'short']) {
      assert.throws(() => renderRules(template, bad));
    }
  });
  it('is default-deny and never open', () => {
    assert.match(template, /match \/\{document=\*\*\} \{ allow read, write: if false; \}/);
    assert.doesNotMatch(template, /if true/);
  });
});
