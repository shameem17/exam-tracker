import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

const TONES = {
  error: 'border-danger/30 bg-danger/10',
  success: 'border-success/30 bg-success/10',
  info: 'border-border bg-muted',
};

export function Alert({
  tone = 'info',
  className,
  ...props
}: ComponentProps<'div'> & { tone?: keyof typeof TONES }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('rounded-md border px-3 py-2 text-sm', TONES[tone], className)}
      {...props}
    />
  );
}
