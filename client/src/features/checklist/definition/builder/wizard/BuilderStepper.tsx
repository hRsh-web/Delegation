import { useEffect, useRef } from 'react';
import { ArrowLeft, Check, AlertTriangle, Lock, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface StepItem {
  label: string;
  description?: string;
  icon?: LucideIcon;
  summary?: string;
}

interface BuilderStepperProps {
  steps: readonly StepItem[];
  current: number;
  maxReached: number;
  allUnlocked: boolean;
  isStepValid: (index: number) => boolean;
  onSelect: (index: number) => void;
  onExit?: () => void;
  className?: string;
}

type StepState = 'current' | 'done' | 'attention' | 'locked' | 'upcoming';

const STATE_LABEL: Record<StepState, string> = {
  current: 'In progress',
  done: 'Completed',
  attention: 'Needs attention',
  locked: 'Locked, complete the previous steps first',
  upcoming: 'Not started',
};

const TILE_TONE: Record<StepState, string> = {
  current: 'bg-sky-brand text-sky-brand-ink ring-4 ring-sky-brand/25',
  done: 'bg-sky-brand text-sky-brand-ink',
  attention: 'bg-warning/15 text-warning border-2 border-warning/50',
  locked: 'bg-surface-hover text-text-light border border-border/70',
  upcoming: 'bg-surface text-text-secondary border border-border/80 group-hover:border-primary-400/60',
};

const BADGE_TONE: Partial<Record<StepState, string>> = {
  done: 'bg-success text-white',
  attention: 'bg-warning text-white',
  locked: 'bg-text-muted text-white',
};

const BADGE_ICON: Partial<Record<StepState, LucideIcon>> = {
  done: Check,
  attention: AlertTriangle,
  locked: Lock,
};

const stateOf = (index: number, current: number, maxReached: number, allUnlocked: boolean, valid: boolean): StepState => {
  if (index === current) return 'current';
  if (index < current) return valid ? 'done' : 'attention';
  if (!valid && (allUnlocked || index <= maxReached)) return 'attention';
  if (index > maxReached && !allUnlocked) return 'locked';
  return 'upcoming';
};

const StepTile = ({ step, index, state }: { step: StepItem; index: number; state: StepState }) => {
  const Icon = step.icon;
  const Badge = BADGE_ICON[state];
  return (
    <span className="relative inline-flex shrink-0">
      <span className={cn('flex size-8 items-center justify-center rounded-full t-meta sm:size-10 font-display font-bold transition-[background-color,box-shadow,border-color,color] duration-200 ease-out', TILE_TONE[state])}>
        {Icon ? <Icon className="size-4 sm:size-[18px]" strokeWidth={2.25} aria-hidden="true" /> : index + 1}
      </span>
      {Badge && (
        <span
          className={cn('absolute -bottom-1 -right-1 flex size-4.5 items-center justify-center rounded-full border-2 border-surface', BADGE_TONE[state])}
          aria-hidden="true"
        >
          <Badge size={9} strokeWidth={3.5} />
        </span>
      )}
    </span>
  );
};

/** The text under a step's label: the saved summary, or the state when there is none. */
const subLabelOf = (step: StepItem, state: StepState, locked: boolean) => {
  if (state === 'attention') return 'Needs attention';
  if (step.summary) return step.summary;
  if (locked) return 'Locked';
  if (state === 'done') return 'Done';
  if (state === 'current') return 'In progress';
  return 'Upcoming';
};

/**
 * One horizontal strip for every width. Steps keep a fixed minimum width and the strip scrolls
 * sideways, so nothing is clipped; the current step is centred in it with a smooth scroll.
 */
export const BuilderStepper = ({
  steps,
  current,
  maxReached,
  allUnlocked,
  isStepValid,
  onSelect,
  onExit,
  className = '',
}: BuilderStepperProps) => {
  const states = steps.map((_, index) => stateOf(index, current, maxReached, allUnlocked, isStepValid(index)));
  const doneCount = states.filter((s) => s === 'done').length;
  const scrollerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  // Scrolls only the strip. scrollIntoView would also move the page or dialog around it.
  useEffect(() => {
    const scroller = scrollerRef.current;
    const item = itemRefs.current[current];
    if (!scroller || !item) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = item.offsetLeft + item.offsetWidth / 2 - scroller.clientWidth / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [current]);

  return (
    <nav aria-label="Checklist builder progress" className={cn('flex min-w-0 items-center gap-2', className)}>
      {onExit && (
        <button
          type="button"
          onClick={onExit}
          aria-label="Back to Recurring Checklists"
          className="sm:hidden -ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
      )}
      <div ref={scrollerRef} className="no-scrollbar relative min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
        <ol className="flex items-stretch p-1">
          {steps.map((step, index) => {
            const state = states[index];
            const locked = state === 'locked';
            const isLast = index === steps.length - 1;
            const connectorFilled = index < current;
            return (
              <li
                key={step.label}
                ref={(el) => { itemRefs.current[index] = el; }}
                className="relative flex w-20 shrink-0 sm:w-auto sm:min-w-28 sm:flex-1 sm:basis-0"
              >
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-[calc(50%+1.5rem)] top-5 h-1 w-[calc(100%-3rem)] sm:left-[calc(50%+1.75rem)] sm:top-[1.625rem] sm:w-[calc(100%-3.5rem)] -translate-y-1/2 overflow-hidden rounded-full bg-border/70"
                  >
                    <span className={cn('block h-full rounded-full bg-sky-brand transition-[width] duration-200 ease-[cubic-bezier(0.2,0,0,1)]', connectorFilled ? 'w-full' : 'w-0')} />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => !locked && onSelect(index)}
                  disabled={locked}
                  aria-current={state === 'current' ? 'step' : undefined}
                  aria-label={`Step ${index + 1}: ${step.label}. ${STATE_LABEL[state]}`}
                  title={step.summary}
                  className={cn(
                    'group flex w-full min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-1 sm:gap-1.5 sm:px-1.5 sm:py-1.5 text-center outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-500/50',
                    locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-surface-hover',
                    state === 'current' && 'bg-sky-brand/10 ring-1 ring-sky-brand/30',
                  )}
                >
                  <StepTile step={step} index={index} state={state} />
                  <span
                    className={cn(
                      't-meta font-display whitespace-nowrap',
                      state === 'current' && 'font-bold text-sky-brand-text',
                      state === 'done' && 'font-semibold text-text',
                      state === 'attention' && 'font-semibold text-warning',
                      (state === 'locked' || state === 'upcoming') && 'font-medium text-text-muted',
                    )}
                  >
                    {step.label}
                  </span>
                  <span
                    className={cn(
                      'max-sm:hidden t-meta font-display line-clamp-2 break-words leading-4',
                      state === 'attention' ? 'text-warning' : 'text-text-muted',
                    )}
                  >
                    {subLabelOf(step, state, locked)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="sr-only" aria-live="polite">{doneCount} of {steps.length} steps complete</p>
    </nav>
  );
};
