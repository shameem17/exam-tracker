import { PageHeader } from '@/components/common/PageHeader';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import { Card } from '@/components/ui/card';
import { getPage } from '@/config/navigation';
import { useAuth } from '@/features/auth/AuthContext';
import { ExamDefaultsSection } from '@/features/defaults/ExamDefaultsSection';
import { DatabaseCheck } from '@/features/settings/DatabaseCheck';

export function SettingsPage() {
  const { state } = useAuth();
  const { label, description } = getPage('settings');
  return (
    <>
      <PageHeader title={label} description={description} />
      <div className="max-w-4xl space-y-4">
        <ExamDefaultsSection />
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="text-sm text-muted-foreground">Saved on this device.</p>
          </div>
          <ThemeSwitcher />
        </Card>
        <Card className="space-y-1">
          <h2 className="font-semibold">Account</h2>
          <p className="text-sm break-all text-muted-foreground">
            Signed in as {state.status === 'authorized' ? state.email : ''}
          </p>
        </Card>
        <DatabaseCheck />
      </div>
    </>
  );
}
