import { cn } from '@/lib/utils';

export interface UnderlineOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

interface UnderlineTabsProps<T extends string> {
  label: string;
  /** Null when no option is the current choice, so none is underlined. */
  value: T | null;
  options: readonly UnderlineOption<T>[];
  onChange: (next: T) => void;
}

/** Text choices with an underline under the chosen one. Reads as a row of tabs, not a row of buttons. */
export const UnderlineTabs = <T extends string>({ label, value, options, onChange }: UnderlineTabsProps<T>) => (
  <div role="group" aria-label={label} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
    {options.map((o) => {
      const active = o.value === value;
      return (
        <button
          key={o.value}
          type="button"
          aria-pressed={active}
          title={o.title ?? o.label}
          onClick={() => onChange(o.value)}
          className={cn(
            'relative inline-flex h-9 cursor-pointer items-center whitespace-nowrap rounded-sm t-meta font-display font-semibold outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-500/40',
            'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors after:duration-150',
            active ? 'text-text after:bg-primary-600' : 'text-text-muted after:bg-transparent hover:text-text',
          )}
        >
          {o.label}
        </button>
      );
    })}
  </div>
);
