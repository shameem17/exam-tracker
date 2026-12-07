import type { ReactNode } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { MessageScreen } from '@/components/common/screens';
import { AppLayout } from '@/components/layout/AppLayout';
import { readEnv } from '@/config/readEnv';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ExamDraftProvider } from '@/features/exams/ExamDraftProvider';
import { ExamsProvider } from '@/features/exams/ExamsProvider';
import { AnalyticsPage } from '@/pages/AnalyticsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { SubjectAnalyticsPage } from '@/pages/SubjectAnalyticsPage';
import { BackupPage } from '@/pages/BackupPage';
import { GoalsPage } from '@/pages/GoalsPage';
import { WeaknessPage } from '@/pages/WeaknessPage';
import { TrackPage } from '@/pages/TrackPage';
import { EditExamPage } from '@/pages/EditExamPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { ReportPage } from '@/pages/ReportPage';
import { ThemeProvider } from '@/features/theme/ThemeProvider';
import { ToastProvider } from '@/features/toast/ToastProvider';
import { LoginPage } from '@/pages/LoginPage';
import { NewExamPage } from '@/pages/NewExamPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { PlaceholderPage } from '@/pages/PlaceholderPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SubjectsPage } from '@/pages/SubjectsPage';
import { getServices } from '@/services/firebase/client';
import { RouteGuard } from './guards';
import { NEW_EXAM_PATH, PAGES, type NavKey } from '@/config/navigation';

const envResult = readEnv(import.meta.env);

// Sections without an entry here show their empty state.
const BUILT_PAGES: Partial<Record<NavKey, ReactNode>> = {
  dashboard: <DashboardPage />,
  bcs: <TrackPage track="bcs" />,
  cse: <TrackPage track="cse" />,
  analytics: <AnalyticsPage />,
  weakness: <WeaknessPage />,
  goals: <GoalsPage />,
  backup: <BackupPage />,
  exams: <HistoryPage />,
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
            {/* Drafts and loaded exams live only while you are signed in. */}
            <Route element={<ExamsProvider><ExamDraftProvider><AppLayout /></ExamDraftProvider></ExamsProvider>}>
              <Route path={NEW_EXAM_PATH} element={<NewExamPage />} />
              <Route path="/exams/:id" element={<ReportPage />} />
              <Route path="/analytics/subject/:id" element={<SubjectAnalyticsPage />} />
              <Route path="/exams/:id/edit" element={<EditExamPage />} />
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
