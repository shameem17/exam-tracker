import { Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';

export function CenteredScreen({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center p-4">{children}</main>;
}

export function LoadingScreen() {
  return (
    <CenteredScreen>
      <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden />
        Checking your session…
      </div>
    </CenteredScreen>
  );
}

export function MessageScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <CenteredScreen>
      <Card className="w-full max-w-md space-y-4">
        <h1 className="text-lg font-semibold">{title}</h1>
        {children}
      </Card>
    </CenteredScreen>
  );
}
