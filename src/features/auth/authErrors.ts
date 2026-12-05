const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/wrong-password': 'Email or password is incorrect.',
  'auth/user-not-found': 'Email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/user-disabled': 'This account is disabled in Firebase Console.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes and try again.',
  'auth/network-request-failed': 'No connection to Firebase. Check your internet and try again.',
  'auth/operation-not-allowed': 'Email/Password sign-in is not enabled in Firebase Console.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The Firebase API key in .env.local is not valid.',
  'auth/invalid-api-key': 'The Firebase API key in .env.local is not valid.',
};

export function authErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  return MESSAGES[code] ?? 'Sign-in failed. Please try again.';
}
