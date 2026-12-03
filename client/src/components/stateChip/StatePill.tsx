import { CheckCircle2, CircleOff, FileClock, PauseCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type StatePillTone = 'live' | 'paused' | 'draft' | 'off';

/** One look per state: the same border, icon size and weight, only the colour changes. */
const LOOK: Record<StatePillTone, { icon: LucideIcon; pill: string }> = {
  live: { icon: CheckCircle2, pill: 'border-success/45 bg-success/10 text-success-strong dark:text-success' },
  paused: { icon: PauseCircle, pill: 'border-text-muted/40 bg-text-muted/10 text-text-secondary' },
  off: { icon: CircleOff, pill: 'border-text-muted/40 bg-text-muted/10 text-text-secondary' },
  draft: { icon: FileClock, pill: 'border-vivid-blue/40 bg-vivid-blue/10 text-vivid-blue-text' },
};

export const StatePill = ({ tone, label, className }: { tone: StatePillTone; label: string; className?: string }) => {
  const { icon: Icon, pill } = LOOK[tone];
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2 t-meta font-display font-bold leading-none whitespace-nowrap', pill, className)}>
      <Icon className="size-3.5" strokeWidth={2.5} aria-hidden />
      {label}
    </span>
  );
};
