export interface AppEnv {
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket?: string;
    messagingSenderId?: string;
    appId: string;
  };
  adminUid: string;
}

export type EnvResult = { ok: true; env: AppEnv } | { ok: false; missing: string[] };

const REQUIRED = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_ADMIN_UID',
] as const;

export function readEnv(source: Record<string, unknown>): EnvResult {
  const get = (key: string) => {
    const value = source[key];
    return typeof value === 'string' ? value.trim() : '';
  };
  const missing = REQUIRED.filter((key) => get(key) === '');
  if (missing.length > 0) return { ok: false, missing };
  return {
    ok: true,
    env: {
      firebase: {
        apiKey: get('VITE_FIREBASE_API_KEY'),
        authDomain: get('VITE_FIREBASE_AUTH_DOMAIN'),
        projectId: get('VITE_FIREBASE_PROJECT_ID'),
        storageBucket: get('VITE_FIREBASE_STORAGE_BUCKET') || undefined,
        messagingSenderId: get('VITE_FIREBASE_MESSAGING_SENDER_ID') || undefined,
        appId: get('VITE_FIREBASE_APP_ID'),
      },
      adminUid: get('VITE_ADMIN_UID'),
    },
  };
}
