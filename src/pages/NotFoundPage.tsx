import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/common/EmptyState';

export function NotFoundPage() {
  return (
    <EmptyState icon={<FileQuestion aria-hidden />} title="Page not found">
      <Link to="/" className="font-medium text-primary underline underline-offset-4">Go to the dashboard</Link>
    </EmptyState>
  );
}
