import { PageHeader } from '@/components/common/PageHeader';
import { getPage } from '@/config/navigation';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';

export function DashboardPage() {
  const { label, description } = getPage('dashboard');
  return (
    <>
      <PageHeader title={label} description={description} />
      <AnalyticsView view="overview" />
    </>
  );
}
