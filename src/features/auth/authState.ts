// Pure auth state logic: no React or Firebase imports, so it can be tested directly.
export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'authorized'; email: string }
  | { status: 'unauthorized' }
  | { status: 'error' };

export type AuthEvent =
  | { type: 'userChanged'; user: { uid: string; email: string | null } | null; adminUid: string }
  | { type: 'dismissUnauthorized' }
  | { type: 'failed' };

export function authReducer(state: AuthState, event: AuthEvent): AuthState {
  switch (event.type) {
    case 'userChanged': {
      const { user, adminUid } = event;
      // A rejected account is signed out immediately; keep explaining why until dismissed.
      if (!user) return state.status === 'unauthorized' ? state : { status: 'signedOut' };
      if (adminUid !== '' && user.uid === adminUid) {
        return { status: 'authorized', email: user.email ?? '' };
      }
      return { status: 'unauthorized' };
    }
    case 'dismissUnauthorized':
      return state.status === 'unauthorized' ? { status: 'signedOut' } : state;
    case 'failed':
      return { status: 'error' };
  }
}

export type AccessDecision = 'loading' | 'error' | 'unauthorized' | 'toLogin' | 'toApp' | 'allow';

export function decideAccess(status: AuthState['status'], route: 'private' | 'login'): AccessDecision {
  if (status === 'loading' || status === 'error' || status === 'unauthorized') return status;
  if (route === 'private') return status === 'authorized' ? 'allow' : 'toLogin';
  return status === 'authorized' ? 'toApp' : 'allow';
}

/** Only ever redirect to a path inside this app. */
export function safeRedirect(from: unknown): string {
  if (typeof from !== 'string' || !from.startsWith('/') || from.startsWith('//') || from.startsWith('/\\')) {
    return '/';
  }
  return from === '/login' || from.startsWith('/login?') ? '/' : from;
}
