const PLACEHOLDER = '__ADMIN_UID__';
const UID_PATTERN = /^[A-Za-z0-9]{20,128}$/;

/** Inserts the admin UID into the rules template. Throws instead of producing weak rules. */
export function renderRules(template, uid) {
  if (!UID_PATTERN.test(uid ?? '')) {
    throw new Error('VITE_ADMIN_UID is missing or is not a Firebase UID. Rules were not generated.');
  }
  if (!template.includes(PLACEHOLDER)) throw new Error('Rules template has no UID placeholder.');
  return template.replaceAll(PLACEHOLDER, uid);
}
