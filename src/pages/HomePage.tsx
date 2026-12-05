import { doc, getDocFromServer } from 'firebase/firestore';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';

type Check = 'idle' | 'running' | 'ok' | 'denied' | 'failed';

/** Temporary Phase 1 page. Replaced by the application layout in Phase 2. */
export function HomePage() {
  const { state, services, logout } = useAuth();
  const [check, setCheck] = useState<Check>('idle');
  const [logoutFailed, setLogoutFailed] = useState(false);

  async function checkDatabase() {
    setCheck('running');
    try {
      await getDocFromServer(doc(services.db, 'settings', 'app'));
      setCheck('ok');
    } catch (error) {
      const code = (error as { code?: string }).code;
      setCheck(code === 'permission-denied' ? 'denied' : 'failed');
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Exam Tracker</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {state.status === 'authorized' ? state.email : ''}
          </p>
        </div>
        <Button variant="outline" onClick={() => logout().catch(() => setLogoutFailed(true))}>
          <LogOut aria-hidden /> Log out
        </Button>
      </header>
      {logoutFailed && <Alert tone="error">Log out failed. Try again.</Alert>}

      <Card className="space-y-3">
        <h2 className="font-semibold">Database access</h2>
        <p className="text-sm text-muted-foreground">
          Confirms your account can read your database. To confirm strangers cannot, run
          {' '}<code>npm run check:security</code>.
        </p>
        <Button onClick={checkDatabase} disabled={check === 'running'}>
          {check === 'running' ? 'Checking…' : 'Check access'}
        </Button>
        {check === 'ok' && <Alert tone="success">Your account can read the database.</Alert>}
        {check === 'denied' && (
          <Alert tone="error">Access denied. Deploy the rules and check that the UID matches.</Alert>
        )}
        {check === 'failed' && (
          <Alert tone="error">Could not reach Firestore. Check that the database exists and you are online.</Alert>
        )}
      </Card>
    </main>
  );
}
