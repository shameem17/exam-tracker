import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import type { FirebaseServices } from '@/services/firebase/client';
import { authReducer, type AuthState } from './authState';

interface AuthContextValue {
  state: AuthState;
  services: FirebaseServices;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  dismissUnauthorized: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  services,
  adminUid,
  children,
}: {
  services: FirebaseServices;
  adminUid: string;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(authReducer, { status: 'loading' });

  useEffect(
    () =>
      onAuthStateChanged(
        services.auth,
        (user) => {
          dispatch({ type: 'userChanged', user, adminUid });
          if (user && user.uid !== adminUid) {
            signOut(services.auth).catch(() => dispatch({ type: 'failed' }));
          }
        },
        () => dispatch({ type: 'failed' }),
      ),
    [services, adminUid],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      services,
      login: async (email, password) => {
        await signInWithEmailAndPassword(services.auth, email.trim(), password);
      },
      logout: () => signOut(services.auth),
      dismissUnauthorized: () => dispatch({ type: 'dismissUnauthorized' }),
    }),
    [state, services],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
