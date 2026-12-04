import { useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Modal } from '../../components/modal/Modal';
import { rememberDashboardOrigin } from '../../lib/dashboardOrigin';
import type { NewItem } from './newGiven';

const SHOWN = 5;

/**
 * The green NEW chip. Tap it to see what is new and jump straight to it. The list opens in the shared
 * Modal, a bottom sheet on phones and a centred dialog from 640px up, so it never covers the card it belongs to.
 */
export const NewChip = ({ items, label, moreHref }: { items: NewItem[]; label: string; moreHref: string }) => {
  const [open, setOpen] = useState(false);
  const extra = items.length - SHOWN;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${items.length} new for you in ${label}. Show them`}
        aria-haspopup="dialog"
        className="pointer-events-auto relative z-10 inline-flex h-5 shrink-0 animate-in cursor-pointer items-center gap-1 rounded-full bg-success px-1.5 t-meta font-display font-bold uppercase leading-none tracking-wide text-white outline-none transition-transform duration-150 ease-out fade-in zoom-in-95 hover:brightness-110 active:scale-95 focus-visible:ring-2 focus-visible:ring-success/50 motion-reduce:animate-none pointer-coarse:h-7 pointer-coarse:px-2.5"
      >
        <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" aria-hidden="true" />
        New {items.length}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title={`New in ${label}`}
        description={`${items.length} ${items.length === 1 ? 'item' : 'items'} waiting for you. Tap one to open it.`}
      >
        <ul className="flex flex-col gap-1">
          {items.slice(0, SHOWN).map((item) => (
            <li key={item.id}>
              <Link
                to={item.href}
                viewTransition
                onClick={() => { rememberDashboardOrigin(item.href); setOpen(false); }}
                className="flex min-h-12 items-center gap-3 rounded-xl border border-border/60 bg-surface px-3.5 py-2.5 outline-none transition-colors duration-150 hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40 active:scale-[0.985]"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="line-clamp-2 t-card font-display font-semibold leading-snug text-text">{item.title}</span>
                  <span className="truncate t-meta text-text-muted">{item.detail}</span>
                </span>
                <ChevronRight size={16} className="shrink-0 text-text-light" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        {extra > 0 && (
          <Link
            to={moreHref}
            viewTransition
            onClick={() => { rememberDashboardOrigin(moreHref); setOpen(false); }}
            className="mt-2 flex min-h-11 items-center justify-center rounded-xl t-meta font-display font-semibold text-primary-700 outline-none hover:bg-surface-hover focus-visible:ring-2 focus-visible:ring-primary-500/40 dark:text-primary-300"
          >
            See {extra} more
          </Link>
        )}
      </Modal>
    </>
  );
};
