export function writeErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  if (code === 'exam/changed') return 'This exam was changed elsewhere. Nothing was saved.';
  if (code === 'exam/missing') return 'This exam no longer exists. Nothing was saved.';
  if (code === 'unavailable') return 'You appear to be offline. Nothing was saved.';
  if (code === 'permission-denied') {
    return 'The database refused this change. Run "npm run deploy:rules" and try again.';
  }
  return 'The change could not be saved. Please try again.';
}
