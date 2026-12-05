// Run on your machine after setup. Acts as a stranger who has your public web config.
import { loadEnvFile } from './lib/env.mjs';

const env = loadEnvFile();
const key = env.VITE_FIREBASE_API_KEY;
const project = env.VITE_FIREBASE_PROJECT_ID;
let failed = false;
const report = (ok, text) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${text}`); if (!ok) failed = true; };

const post = (method, body) =>
  fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${method}?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

try {
  for (const path of ['settings/app', 'exams/security-probe']) {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/${path}`);
    report(res.status === 403, `signed-out read of ${path} is denied (HTTP ${res.status}, expected 403)`);
  }

  const res = await post('signUp', {
    email: `security-probe-${Date.now()}@example.com`,
    password: crypto.randomUUID(),
    returnSecureToken: true,
  });
  const body = await res.json();
  if (res.ok) {
    report(false, 'public sign-up is ENABLED. Turn it off: Authentication > Settings > User actions');
    const removed = await post('delete', { idToken: body.idToken });
    console.log(removed.ok ? '      The probe account was removed.' : `      Delete ${body.email} in the console.`);
  } else {
    const code = body.error?.message ?? 'unknown';
    report(code.startsWith('ADMIN_ONLY_OPERATION'), `public sign-up is refused (${code})`);
  }
} catch (error) {
  report(false, `could not complete the check: ${error.message}`);
}
process.exit(failed ? 1 : 0);
