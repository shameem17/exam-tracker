import type { ComponentProps, ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function Field({ id, label, error, className, ...props }: ComponentProps<'input'> & {
  id: string;
  label: string;
  error?: string;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <Input id={id} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        className={cn(error && 'border-danger', className)} {...props} />
      {error && <p id={`${id}-error`} className="text-sm text-danger">{error}</p>}
    </div>
  );
}

/** A pressable pill. Selection is shown by a tick as well as colour. */
export function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick}
      className={cn(
        'min-h-9 rounded-md border border-border bg-card px-3 py-1.5 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary',
        selected && 'border-primary bg-primary/10 text-primary',
      )}>
      {selected && <span aria-hidden>✓ </span>}{children}
    </button>
  );
}

export function Figures({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm sm:flex sm:flex-wrap sm:gap-x-6">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
