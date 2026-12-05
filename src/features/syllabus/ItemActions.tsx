import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ItemActions({ name, active, first, last, disabled, onMove, onRename, onToggle, onDelete }: {
  name: string;
  active: boolean;
  first: boolean;
  last: boolean;
  disabled: boolean;
  onMove: (direction: -1 | 1) => void;
  onRename: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const icon = 'size-9 px-0';
  return (
    <div className="ml-auto flex items-center gap-1">
      <Button variant="ghost" className={icon} disabled={disabled || first}
        aria-label={`Move ${name} up`} title="Move up" onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden />
      </Button>
      <Button variant="ghost" className={icon} disabled={disabled || last}
        aria-label={`Move ${name} down`} title="Move down" onClick={() => onMove(1)}>
        <ArrowDown aria-hidden />
      </Button>
      <Button variant="ghost" className={icon} disabled={disabled}
        aria-label={`Rename ${name}`} title="Rename" onClick={onRename}>
        <Pencil aria-hidden />
      </Button>
      <Button variant="ghost" className="h-9 w-20 px-0" disabled={disabled}
        aria-label={`${active ? 'Disable' : 'Enable'} ${name}`} onClick={onToggle}>
        {active ? 'Disable' : 'Enable'}
      </Button>
      <Button variant="ghost" className={`${icon} text-danger`} disabled={disabled}
        aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}>
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}
