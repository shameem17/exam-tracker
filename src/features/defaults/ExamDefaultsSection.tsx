import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { TrackSwitcher } from '@/components/common/TrackSwitcher';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CATEGORIES } from '@/config/categories';
import { TRACKS, type TrackId } from '@/config/tracks';
import { defaultsId, effectiveDefaults } from '@/domain/examDefaults';
import { DefaultsForm } from './DefaultsForm';
import { useExamDefaults } from './useExamDefaults';

export function ExamDefaultsSection() {
  const [trackId, setTrackId] = useState<TrackId>('bcs');
  const { repository, status, saved, unreadable, retry } = useExamDefaults();

  return (
    <section aria-labelledby="exam-defaults" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="exam-defaults" className="font-semibold">Exam defaults</h2>
          <p className="text-sm text-muted-foreground">
            Pre-fill new exams. You can change any value on the exam itself. Blank means not set.
          </p>
        </div>
        <TrackSwitcher value={trackId} onChange={setTrackId} />
      </div>

      {status === 'loading' && (
        <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Loading defaults…
        </p>
      )}
      {status === 'error' && (
        <div className="space-y-2">
          <Alert tone="error">Defaults could not be loaded. Check your connection and database rules.</Alert>
          <Button onClick={retry}>Try again</Button>
        </div>
      )}
      {status === 'ready' && unreadable > 0 && (
        <Alert tone="error">{unreadable} saved default record(s) are malformed and ignored.</Alert>
      )}

      {/* Both tracks stay mounted so switching never throws away unsaved typing. */}
      {status === 'ready' && TRACKS.map((track) => (
        <div key={track.id} hidden={track.id !== trackId} className="space-y-3">
          {CATEGORIES.map((category) => {
            const id = defaultsId(track.id, category.id);
            return (
              <DefaultsForm key={id} id={id} title={`${track.label} ${category.label}`}
                current={effectiveDefaults(id, saved)} isSaved={id in saved}
                onSave={(data) => repository.save(id, data)}
                onReset={() => repository.reset(id)} />
            );
          })}
        </div>
      ))}
    </section>
  );
}
