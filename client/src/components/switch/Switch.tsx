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
      // The ::after widens the tap area to 44px tall without changing the layout.
      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5 ring-1 ring-inset transition-colors duration-200 ease-out outline-none after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[\'\'] focus-visible:ring-2 focus-visible:ring-primary-500/50 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
      checked ? 'bg-success-strong ring-success-strong' : 'bg-border-hover ring-border-hover hover:bg-text-light/60',
      className,
    )}
  >
    <span
      aria-hidden
      className={cn(
        'inline-block size-5 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.35)] transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform motion-reduce:transition-none',
        checked ? 'translate-x-5' : 'translate-x-0',
      )}
    />
  </button>
);
