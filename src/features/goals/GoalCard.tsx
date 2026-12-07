import { CircleCheck, CircleDashed, CircleX, Hourglass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { formatNumber } from '@/domain/calculations/exam';
import { goalSentence, targetText } from '@/domain/goalText';
import type { GoalProgress, GoalStatus, PeriodResult } from '@/domain/goals';
import type { Goal } from '@/domain/models/goal';
import { cn } from '@/lib/utils';

const STATUS = {
  met: { word: 'Met', Icon: CircleCheck, tone: 'text-success' },
  'in-progress': { word: 'In progress', Icon: Hourglass, tone: 'text-warning' },
  missed: { word: 'Missed', Icon: CircleX, tone: 'text-danger' },
  'no-data': { word: 'No exams', Icon: CircleDashed, tone: 'text-muted-foreground' },
} as const satisfies Record<GoalStatus, unknown>;

export function StatusBadge({ status }: { status: GoalStatus }) {
  const { word, Icon, tone } = STATUS[status];
  return <span className={cn('inline-flex items-center gap-1 text-sm font-medium', tone)}><Icon className="size-4" aria-hidden />{word}</span>;
}

const reading = (goal: Goal, r: PeriodResult) => {
  if (goal.kind === 'exams') return `${r.exams} of ${goal.target}`;
  return r.value === null ? '—' : formatNumber(r.value, '%');
};

export function GoalCard({ goal, names, progress, onEdit, onToggle, onDelete }: {
  goal: Goal;
  names: { subject: string; topic: string };
  progress: GoalProgress;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { current, history } = progress;
  const ratio = current.value === null ? 0 : Math.min(current.value / goal.target, 1);
  return (
    <Card className={cn('space-y-3 p-4', !goal.active && 'opacity-70')}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="font-semibold">{goalSentence(goal, names)}</h3>
        {goal.active ? <StatusBadge status={current.status} /> : <span className="text-sm text-muted-foreground">Paused</span>}
      </div>
      {goal.active && (
        <>
          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span>This {goal.period}: <strong className="tabular-nums">{reading(goal, current)}</strong>
                {goal.kind !== 'exams' && current.exams > 0 && <span className="text-muted-foreground"> from {current.exams} exam{current.exams === 1 ? '' : 's'}</span>}</span>
              <span className="text-muted-foreground">Target {targetText(goal)}</span>
            </div>
            <div role="progressbar" aria-label="Progress towards target" aria-valuemin={0} aria-valuemax={100}
              aria-valuenow={Math.round(ratio * 100)} className="h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-primary" style={{ width: `${ratio * 100}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{current.range.from} to {current.range.to}</p>
          </div>
          <div>
            <div className="mb-1 text-xs font-medium text-muted-foreground">Earlier {goal.period}s</div>
            <ul className="flex flex-wrap gap-2 text-xs">
              {history.map((h) => (
                <li key={h.range.from} className="rounded-md border border-border px-2 py-1">
                  <span className="text-muted-foreground">{h.range.from}</span>{' '}
                  <span className="tabular-nums">{reading(goal, h)}</span>{' · '}<StatusBadge status={h.status} />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={onEdit}>Edit</Button>
        <Button variant="outline" onClick={onToggle}>{goal.active ? 'Pause' : 'Resume'}</Button>
        <Button variant="ghost" onClick={onDelete}>Delete</Button>
      </div>
    </Card>
  );
}
