import { PageHeader } from '@/components/common/PageHeader';
import { getPage } from '@/config/navigation';
import type { TrackId } from '@/config/tracks';
import { AnalyticsView } from '@/features/analytics/AnalyticsView';
import { CategoryCards } from '@/features/analytics/CategoryCards';

export function TrackPage({ track }: { track: TrackId }) {
  const { label, description } = getPage(track);
  return (
    <>
      <PageHeader title={label} description={description} />
      <CategoryCards track={track} />
      <AnalyticsView view="track" fixedTrack={track} />
    </>
  );
}
