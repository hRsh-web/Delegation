import { Link, useLocation } from 'react-router';
import { Plus } from 'lucide-react';
import { haptic } from '../../lib/haptics';
import { isRunDetailPath } from '../../lib/appNav';

// A floating "new to-do" button shown on every page. It links to the To-Do page's create
// flow (`?create=1`), so the form lives in one place. It sits just above the bottom bar on
// phones only: on larger screens the sidebar already has To-Do.
export const TodoFab = () => {
  const { pathname } = useLocation();
  if (isRunDetailPath(pathname)) return null;

  return (
    <Link
      to="/todo?create=1"
      viewTransition
      onClick={() => haptic('tap')}
      aria-label="New to-do"
      title="New to-do"
      className="fixed right-4 z-30 flex size-14 items-center justify-center rounded-full bg-primary-800 text-white shadow-lg ring-1 ring-inset ring-white/10 outline-none transition-transform duration-150 ease-out cursor-pointer hover:bg-primary-700 focus-visible:ring-2 focus-visible:ring-primary-500/60 active:scale-95 md:hidden dark:bg-primary-700 dark:hover:bg-primary-600"
      style={{ bottom: 'calc(5.75rem + env(safe-area-inset-bottom))' }}
    >
      <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
    </Link>
  );
};
