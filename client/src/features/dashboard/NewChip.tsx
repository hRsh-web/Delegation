import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { rememberDashboardOrigin } from '../../lib/dashboardOrigin';
import type { NewItem } from './newGiven';

const SHOWN = 5;

/** The green NEW chip. Tap it to see what is new and jump straight to it. */
export const NewChip = ({ items, label, moreHref }: { items: NewItem[]; label: string; moreHref: string }) => {
  const extra = items.length - SHOWN;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${items.length} new for you in ${label}. Show them`}
          className="pointer-events-auto relative z-10 inline-flex h-5 shrink-0 animate-in cursor-pointer items-center gap-1 rounded-full bg-success px-1.5 t-meta font-display font-bold uppercase leading-none tracking-wide text-white outline-none transition-transform duration-150 ease-out fade-in zoom-in-95 hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-success/50 motion-reduce:animate-none pointer-coarse:h-7 pointer-coarse:px-2.5"
        >
          <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />
          New {items.length}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 max-w-[calc(100vw-2rem)] p-2">
        <p className="px-2 py-1.5 t-meta font-display font-bold uppercase tracking-wide text-text-muted">New in {label}</p>
        <ul className="flex flex-col gap-0.5">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <Link
                to={item.href}
                viewTransition
                onClick={() => rememberDashboardOrigin(item.href)}
                className="flex min-h-11 items-center gap-2 rounded-xl px-2 py-1.5 outline-none transition-colors duration-150 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate t-card font-display font-semibold text-text">{item.title}</span>
                  <span className="truncate t-meta text-text-muted">{item.detail}</span>
                </span>
                <ChevronRight size={14} className="shrink-0 text-text-light" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        {extra > 0 && (
          <Link
            to={moreHref}
            viewTransition
            onClick={() => rememberDashboardOrigin(moreHref)}
            className="mt-1 flex min-h-11 items-center justify-center rounded-xl t-meta font-display font-semibold text-primary-700 outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-primary-300"
          >
            See {extra} more
          </Link>
        )}
      </PopoverContent>
    </Popover>
  );
};
