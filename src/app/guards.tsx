import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingScreen, MessageScreen } from '@/components/common/screens';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { decideAccess, safeRedirect } from '@/features/auth/authState';

export function RouteGuard({ route }: { route: 'private' | 'login' }) {
  const { state, dismissUnauthorized } = useAuth();
  const location = useLocation();

  switch (decideAccess(state.status, route)) {
    case 'loading':
      return <LoadingScreen />;
    case 'error':
      return (
        <MessageScreen title="Could not verify your session">
          <p className="text-sm text-muted-foreground">Check your connection and reload.</p>
          <Button onClick={() => window.location.reload()}>Reload</Button>
        </MessageScreen>
      );
    case 'unauthorized':
      return (
        <MessageScreen title="Access denied">
          <p className="text-sm text-muted-foreground">
            This account is not authorized to use this application. It has been signed out.
          </p>
          <Button onClick={dismissUnauthorized}>Back to sign in</Button>
        </MessageScreen>
      );
    case 'toLogin':
      return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    case 'toApp':
      return <Navigate to={safeRedirect(location.state?.from)} replace />;
    case 'allow':
      return <Outlet />;
  }
}
