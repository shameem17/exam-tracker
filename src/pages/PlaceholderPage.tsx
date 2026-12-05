import { Inbox } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { getPage, type NavKey } from '@/config/navigation';

/** Honest empty state for pages whose phase has not been built. Never shows sample data. */
export function PlaceholderPage({ page }: { page: NavKey }) {
  const { label, description, phase } = getPage(page);
  return (
    <>
      <PageHeader title={label} description={description} />
      <EmptyState icon={<Inbox aria-hidden />} title="Nothing here yet">
        This page is planned for Phase {phase}.
      </EmptyState>
    </>
  );
}
