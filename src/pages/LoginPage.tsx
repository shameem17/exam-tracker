import { Eye, EyeOff, GraduationCap, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CenteredScreen } from '@/components/common/screens';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/features/auth/AuthContext';
import { authErrorMessage } from '@/features/auth/authErrors';

export function LoginPage() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <CenteredScreen>
      <div className="fixed top-4 right-4">
        <ThemeSwitcher />
      </div>
      <Card className="w-full max-w-sm space-y-6">
        <header className="space-y-1">
          <GraduationCap className="size-8 text-primary" aria-hidden />
          <h1 className="text-xl font-semibold">Exam Tracker</h1>
          <p className="text-sm text-muted-foreground">Private access. Sign in to continue.</p>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="email" className="text-sm font-medium">Email</label>
            <Input id="email" type="email" autoComplete="username" required
              value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="password" className="text-sm font-medium">Password</label>
            <div className="relative">
              <Input id="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                required className="pr-10" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={busy} />
              <button type="button" onClick={() => setVisible((v) => !v)}
                aria-label={visible ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted-foreground">
                {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>
          {error && <Alert tone="error">{error}</Alert>}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy && <Loader2 className="animate-spin" aria-hidden />}
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </Card>
    </CenteredScreen>
  );
}
