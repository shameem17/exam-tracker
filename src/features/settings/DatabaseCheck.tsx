import { doc, getDocFromServer } from 'firebase/firestore';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/AuthContext';

type Check = 'idle' | 'running' | 'ok' | 'denied' | 'failed';

export function DatabaseCheck() {
  const { services } = useAuth();
  const [check, setCheck] = useState<Check>('idle');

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
  );
}
