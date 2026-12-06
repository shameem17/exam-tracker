import { PageHeader } from '@/components/common/PageHeader';
import { getPage } from '@/config/navigation';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';

export function AnalyticsPage() {
  const { label, description } = getPage('analytics');
  return (
    <>
      <PageHeader title={label} description={description} />
      <AnalyticsView view="full" />
    </>
  );
}
