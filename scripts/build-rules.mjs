import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { loadEnvFile } from './lib/env.mjs';
import { renderRules } from './lib/rules.mjs';

try {
  const uid = loadEnvFile().VITE_ADMIN_UID;
  const rules = renderRules(readFileSync('firestore.rules.template', 'utf8'), uid);
  writeFileSync('firestore.rules', rules);
  console.log('firestore.rules generated for your admin UID.');
} catch (error) {
  rmSync('firestore.rules', { force: true }); // never leave stale rules behind to be deployed
  console.error(error.message);
  process.exit(1);
}
