import type { ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { MessageScreen } from '@/components/common/screens';
import { AppLayout } from '@/components/layout/AppLayout';
import { readEnv } from '@/config/readEnv';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ThemeProvider } from '@/features/theme/ThemeProvider';
import { ToastProvider } from '@/features/toast/ToastProvider';
import { LoginPage } from '@/pages/LoginPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SubjectsPage } from '@/pages/SubjectsPage';
import { getServices } from '@/services/firebase/client';
import { RouteGuard } from './guards';
import { PAGES, type NavKey } from '@/config/navigation';

const envResult = readEnv(import.meta.env);

// Sections without an entry here show their empty state.
const BUILT_PAGES: Partial<Record<NavKey, ReactNode>> = {
  subjects: <SubjectsPage />,
  settings: <SettingsPage />,
};

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AppContent />
      </ToastProvider>
    </ThemeProvider>
  );
}

function AppContent() {
  if (!envResult.ok) {
    return (
      <MessageScreen title="Setup needed">
        <p className="text-sm">Add these to <code>.env.local</code>, then restart <code>npm run dev</code>:</p>
        <ul className="list-disc pl-5 font-mono text-sm">
          {envResult.missing.map((name) => <li key={name}>{name}</li>)}
        </ul>
      </MessageScreen>
    );
  }
  const { env } = envResult;
  return (
    <AuthProvider services={getServices(env)} adminUid={env.adminUid}>
      <BrowserRouter>
        <Routes>
          <Route element={<RouteGuard route="login" />}>
            <Route path="/login" element={<LoginPage />} />
          </Route>
          <Route element={<RouteGuard route="private" />}>
            <Route element={<AppLayout />}>
              {PAGES.map(({ key, path }) => (
                <Route key={key} path={path}
                  element={BUILT_PAGES[key] ?? <PlaceholderPage page={key} />} />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
