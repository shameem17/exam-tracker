import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '@/features/theme/theme';
import { useTheme } from '@/features/theme/ThemeProvider';
import { cn } from '@/lib/utils';

const OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'light', label: 'Light theme', Icon: Sun },
  { value: 'dark', label: 'Dark theme', Icon: Moon },
  { value: 'system', label: 'Match system theme', Icon: Monitor },
];

export function ThemeSwitcher() {
  const { preference, setPreference } = useTheme();
  return (
    <div role="group" aria-label="Theme" className="inline-flex rounded-md border border-border bg-card p-0.5">
      {OPTIONS.map(({ value, label, Icon }) => (
        <button key={value} type="button" title={label} aria-label={label}
          aria-pressed={preference === value} onClick={() => setPreference(value)}
          className={cn(
            'flex size-8 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary',
            preference === value && 'bg-muted text-foreground',
          )}>
          <Icon className="size-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
