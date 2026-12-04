import { useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Lock, type LucideIcon } from 'lucide-react';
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
  /**
   * `list`: the numbered step card for wide screens. `timeline`: the compact vertical timeline for phones.
   * `strip`: one row of progress bars, for the edit dialog, where the dialog header is the only sticky part.
   */
  variant: 'list' | 'timeline' | 'strip';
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

const stateOf = (index: number, current: number, maxReached: number, allUnlocked: boolean, valid: boolean): StepState => {
  if (index === current) return 'current';
  if (index < current) return valid ? 'done' : 'attention';
  if (!valid && (allUnlocked || index <= maxReached)) return 'attention';
  if (index > maxReached && !allUnlocked) return 'locked';
  return 'upcoming';
};

/** The small numbered circle of the step card: filled green when done, outlined when current. */
const NumberDot = ({ index, state }: { index: number; state: StepState }) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex size-6 shrink-0 items-center justify-center rounded-full t-meta font-display font-bold tabular-nums transition-colors duration-200 ease-out',
      state === 'done' && 'bg-success text-white',
      state === 'current' && 'border-2 border-text bg-surface text-text',
      state === 'attention' && 'border-2 border-warning bg-warning/10 text-warning',
      state === 'locked' && 'border border-border bg-surface-hover text-text-light',
      state === 'upcoming' && 'border border-border bg-surface text-text-muted',
    )}
  >
    {state === 'locked' ? <Lock size={11} strokeWidth={2.5} /> : index + 1}
  </span>
);

const SMALL_LABEL: Partial<Record<StepState, string>> = {
  done: 'Completed',
  attention: 'Needs attention',
};

const SMALL_LABEL_TONE: Partial<Record<StepState, string>> = {
  done: 'text-success',
  attention: 'text-warning',
};

/** Wide screens: one soft card listing every step, numbered, with the current one lightly highlighted. */
const StepList = ({ steps, states, onSelect, className }: { steps: readonly StepItem[]; states: StepState[]; onSelect: (i: number) => void; className?: string }) => (
  <nav aria-label="Checklist builder progress" className={cn('rounded-2xl border border-border/60 bg-surface p-4 shadow-sm', className)}>
    <ol className="flex flex-col gap-1">
      {steps.map((step, index) => {
        const state = states[index];
        const locked = state === 'locked';
        const small = SMALL_LABEL[state];
        return (
          <li key={step.label}>
            <button
              type="button"
              onClick={() => !locked && onSelect(index)}
              disabled={locked}
              aria-current={state === 'current' ? 'step' : undefined}
              aria-label={`Step ${index + 1}: ${step.label}. ${STATE_LABEL[state]}`}
              title={step.summary}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-sky-brand/40',
                state === 'current' ? 'bg-surface-hover' : locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-surface-hover/60',
              )}
            >
              <NumberDot index={index} state={state} />
              <span className="flex min-w-0 flex-col gap-0.5">
                {small && <span className={cn('text-[11px] font-display font-semibold uppercase leading-none tracking-wide', SMALL_LABEL_TONE[state])}>{small}</span>}
                <span className={cn('truncate font-display text-sm leading-5', state === 'current' ? 'font-semibold text-text' : state === 'done' ? 'font-medium text-text' : 'font-medium text-text-muted')}>
                  {step.label}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
    <p className="sr-only" aria-live="polite">{states.filter((s) => s === 'done').length} of {steps.length} steps complete</p>
  </nav>
);

/**
 * Phones: a vertical timeline. The current step is a soft raised card with its description; the
 * other steps are quiet lines. It starts collapsed to just that card so the form stays in view.
 */
const StepTimeline = ({ steps, current, states, onSelect, onExit, className }: { steps: readonly StepItem[]; current: number; states: StepState[]; onSelect: (i: number) => void; onExit?: () => void; className?: string }) => {
  const [open, setOpen] = useState(false);
  const progress = steps.length > 1 ? (current / (steps.length - 1)) * 100 : 0;
  return (
    <nav aria-label="Checklist builder progress" className={cn('flex min-w-0 items-start gap-2', className)}>
      {onExit && (
        <button
          type="button"
          onClick={onExit}
          aria-label="Back to Recurring Checklists"
          className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-text-secondary hover:bg-surface-hover outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
      )}
      <ol className="relative flex min-w-0 flex-1 flex-col gap-1">
        {open && (
          <>
            <span aria-hidden="true" className="absolute bottom-3 left-[5px] top-3 w-0.5 rounded-full bg-border/70" />
            <span aria-hidden="true" className="absolute left-[5px] top-3 w-0.5 rounded-full bg-sky-brand transition-[height] duration-300 ease-out" style={{ height: `calc((100% - 1.5rem) * ${progress / 100})` }} />
          </>
        )}
        {steps.map((step, index) => {
          const state = states[index];
          const isCurrent = state === 'current';
          if (!open && !isCurrent) return null;
          const locked = state === 'locked';
          return (
            <li key={step.label} className="relative pl-6">
              <span
                aria-hidden="true"
                className={cn(
                  'absolute left-0 top-1/2 flex size-3 -translate-y-1/2 items-center justify-center rounded-full ring-4 ring-surface transition-colors duration-200',
                  isCurrent && 'bg-sky-brand',
                  state === 'done' && 'bg-sky-brand/70 text-white',
                  state === 'attention' && 'bg-warning',
                  (state === 'upcoming' || locked) && 'border-2 border-border bg-surface',
                  !open && 'hidden',
                )}
              >
                {state === 'done' && <Check size={8} strokeWidth={4} />}
              </span>
              {isCurrent ? (
                <button
                  type="button"
                  onClick={() => setOpen((v) => !v)}
                  aria-expanded={open}
                  aria-label={`Step ${index + 1} of ${steps.length}: ${step.label}. ${open ? 'Hide' : 'Show'} all steps`}
                  className="flex w-full items-center gap-3 rounded-xl border border-border/40 bg-surface px-3.5 py-2.5 text-left shadow-[0_6px_20px_-8px_rgb(15_23_42/0.22)] outline-none transition-shadow duration-200 focus-visible:ring-2 focus-visible:ring-sky-brand/40 cursor-pointer"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-display text-sm font-bold leading-5 text-text">{step.label}</span>
                    {step.description && <span className="text-xs leading-4 text-text-muted">{step.description}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-sky-brand/10 px-2 py-1 t-meta font-display font-semibold tabular-nums text-sky-brand-text">
                    {index + 1}/{steps.length}
                    <ChevronDown size={12} strokeWidth={3} aria-hidden="true" className={cn('transition-transform duration-200', open && 'rotate-180')} />
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { if (!locked) { onSelect(index); setOpen(false); } }}
                  disabled={locked}
                  aria-label={`Step ${index + 1}: ${step.label}. ${STATE_LABEL[state]}`}
                  className={cn(
                    'flex min-h-9 w-full items-center gap-2 rounded-lg px-1 text-left font-display text-sm outline-none focus-visible:ring-2 focus-visible:ring-sky-brand/40',
                    locked ? 'cursor-not-allowed text-text-light' : 'cursor-pointer text-text-muted hover:text-text',
                    state === 'attention' && 'text-warning',
                  )}
                >
                  {step.label}
                  {state === 'attention' && <span className="t-meta font-semibold">· Needs attention</span>}
                </button>
              )}
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{states.filter((s) => s === 'done').length} of {steps.length} steps complete</p>
    </nav>
  );
};

const BAR_TONE: Record<StepState, string> = {
  current: 'bg-sky-brand',
  done: 'bg-sky-brand/70',
  attention: 'bg-warning',
  locked: 'bg-border',
  upcoming: 'bg-border',
};

/**
 * Edit dialog: one row of progress bars that scrolls with the form, so the dialog keeps a single
 * sticky header. Each bar is a 44px tap target. The step name shows above the bars on phones and
 * under each bar from sm up.
 */
const StepStrip = ({ steps, current, states, onSelect, className }: { steps: readonly StepItem[]; current: number; states: StepState[]; onSelect: (i: number) => void; className?: string }) => (
  <nav aria-label="Checklist builder progress" className={cn('flex min-w-0 flex-col gap-1', className)}>
    <p className="t-meta font-display text-text-muted sm:hidden">
      Step {current + 1} of {steps.length} · <span className="font-bold text-text">{steps[current]?.label}</span>
    </p>
    <ol className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((step, index) => {
        const state = states[index];
        const locked = state === 'locked';
        const isCurrent = state === 'current';
        return (
          <li key={step.label} className="min-w-0">
            <button
              type="button"
              onClick={() => !locked && onSelect(index)}
              disabled={locked}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`Step ${index + 1}: ${step.label}. ${STATE_LABEL[state]}`}
              title={step.summary}
              className={cn(
                'flex h-11 w-full flex-col justify-center gap-1.5 rounded-lg outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-sky-brand/40',
                locked ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
            >
              <span aria-hidden="true" className={cn('block h-1 w-full rounded-full transition-colors duration-200', BAR_TONE[state])} />
              <span
                aria-hidden="true"
                className={cn(
                  'hidden truncate t-meta font-display sm:block',
                  isCurrent ? 'font-bold text-text' : state === 'attention' ? 'font-semibold text-warning' : 'text-text-muted',
                )}
              >
                {step.label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
    <p className="sr-only" aria-live="polite">{states.filter((s) => s === 'done').length} of {steps.length} steps complete</p>
  </nav>
);

export const BuilderStepper = ({
  steps, current, maxReached, allUnlocked, isStepValid, onSelect, onExit, variant, className,
}: BuilderStepperProps) => {
  const states = steps.map((_, index) => stateOf(index, current, maxReached, allUnlocked, isStepValid(index)));
  if (variant === 'list') return <StepList steps={steps} states={states} onSelect={onSelect} className={className} />;
  if (variant === 'strip') return <StepStrip steps={steps} current={current} states={states} onSelect={onSelect} className={className} />;
  return <StepTimeline steps={steps} current={current} states={states} onSelect={onSelect} onExit={onExit} className={className} />;
};
