import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { MessageScreen } from '@/components/common/screens';
import { readEnv } from '@/config/readEnv';
import { AuthProvider } from '@/features/auth/AuthContext';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { getServices } from '@/services/firebase/client';
import { RouteGuard } from './guards';

const envResult = readEnv(import.meta.env);

export function App() {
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
            <Route path="/" element={<HomePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
