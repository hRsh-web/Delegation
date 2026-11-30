import { Camera } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PhotoStatusIconProps {
  count: number;
}

// One icon says whether this answer's photo is in or still needed. The text lives in the label
// for screen readers and the tooltip, not on the card.
export const PhotoStatusIcon = ({ count }: PhotoStatusIconProps) => {
  const done = count > 0;
  const label = done ? `Photo added${count > 1 ? ` (${count})` : ''}` : 'Photo needed';
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn(
        'relative flex size-11 shrink-0 items-center justify-center rounded-full border sm:size-8',
        done ? 'border-success/40 bg-success/10 text-success' : 'border-warning/40 bg-warning/10 text-warning',
      )}
    >
      <Camera size={16} aria-hidden />
      {count > 1 && (
        <span aria-hidden className="absolute -right-1 -top-1 min-w-4 rounded-full bg-success px-1 text-center t-meta font-display font-semibold leading-4 text-white tabular-nums">
          {count}
        </span>
      )}
    </span>
  );
};
