import { cn } from '@/lib/utils';

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  disabled?: boolean;
  className?: string;
}

// A pill track with a shadowed thumb. The thumb travels 20px: track 44px, 2px padding each side, 20px thumb.
export const Switch = ({ checked, onChange, id, disabled, className }: SwitchProps) => (
  <button
    type="button"
    id={id}
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={cn(
      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 ease-out outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
      checked ? 'bg-primary-600' : 'bg-border-hover',
      className,
    )}
  >
    <span
      aria-hidden
      className={cn(
        'inline-block size-5 rounded-full bg-white shadow-md transition-transform duration-200 ease-out motion-reduce:transition-none',
        checked ? 'translate-x-5' : 'translate-x-0',
      )}
    />
  </button>
);
