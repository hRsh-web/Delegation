import { cn } from '@/lib/utils';
import type { AnswerMode } from '../../../../api/checklistCreateImport';

const ANSWER_MODE_OPTIONS: readonly { value: AnswerMode; short: string; full: string }[] = [
  { value: 'YES_PHOTO_NO_REMARKS', short: 'Yes/No', full: 'Yes with photo, No with remarks' },
  { value: 'PHOTO_ONLY', short: 'Photo only', full: 'Photo only' },
];

interface AnswerModeSwitchProps {
  /** The answer in effect. Omit it for a switch that only acts, such as "set all", so no option looks chosen. */
  value?: AnswerMode;
  onChange: (next: AnswerMode) => void;
  label: string;
  disabled?: boolean;
}

// Two-option segmented control. The same look serves a row's answer and the bulk actions.
export const AnswerModeSwitch = ({ value, onChange, label, disabled = false }: AnswerModeSwitchProps) => (
  <div role="group" aria-label={label} className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5">
    {ANSWER_MODE_OPTIONS.map((opt) => {
      const active = value === opt.value;
      return (
        <button
          key={opt.value}
          type="button"
          disabled={disabled}
          aria-pressed={value === undefined ? undefined : active}
          title={`${label}: ${opt.full}`}
          onClick={() => onChange(opt.value)}
          className={cn(
            'inline-flex h-8 cursor-pointer items-center justify-center rounded-md px-3 t-meta font-display font-semibold whitespace-nowrap outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-40 pointer-coarse:h-11',
            active ? 'bg-primary-600 text-white' : 'text-text-secondary hover:bg-surface-hover hover:text-text',
          )}
        >
          {opt.short}
        </button>
      );
    })}
  </div>
);
