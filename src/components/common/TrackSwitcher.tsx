import { TRACKS, type TrackId } from '@/config/tracks';
import { cn } from '@/lib/utils';

export function TrackSwitcher({ value, onChange }: { value: TrackId; onChange: (next: TrackId) => void }) {
  return (
    <div role="group" aria-label="Preparation track" className="inline-flex rounded-md border border-border bg-card p-0.5">
      {TRACKS.map((track) => (
        <button key={track.id} type="button" aria-pressed={track.id === value} onClick={() => onChange(track.id)}
          className={cn('h-8 rounded px-5 text-sm font-medium text-muted-foreground',
            track.id === value && 'bg-primary text-primary-foreground')}>
          {track.label}
        </button>
      ))}
    </div>
  );
}
