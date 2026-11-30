import { lazy, Suspense } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { Skeleton } from '../../components';
import { ADMIN_AREA_ROLES } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';
import { PeriodTabControl } from '../dashboard/PeriodTabControl';
import { FillHeatmapPage } from './FillHeatmapPage';

const ChecklistWeeklyReport = lazy(() => import('../checklist').then((m) => ({ default: m.ChecklistWeeklyReport })));
const ChecklistComplianceBoard = lazy(() => import('../checklist').then((m) => ({ default: m.ChecklistComplianceBoard })));

type FillTab = 'person' | 'checklist' | 'compliance';

const LABELS: Record<FillTab, string> = { person: 'By person', checklist: 'By checklist', compliance: 'Compliance' };

// By person and By checklist share one page. The grouping lives in `?by=checklist`, so switching
// swaps the body in place and never changes the page. Compliance keeps its own route.
export const FillHub = ({ tab }: { tab?: 'compliance' }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const canSeeCompliance = !!user && ADMIN_AREA_ROLES.includes(user.role);
  if (tab === 'compliance' && user && !canSeeCompliance) return <Navigate to="/team/fill" replace />;

  const current: FillTab = tab === 'compliance' ? 'compliance' : params.get('by') === 'checklist' ? 'checklist' : 'person';
  const options: readonly FillTab[] = canSeeCompliance ? ['person', 'checklist', 'compliance'] : ['person', 'checklist'];

  const choose = (next: FillTab) => {
    if (next === 'compliance') {
      void navigate('/team/fill/compliance');
      return;
    }
    if (tab === 'compliance') {
      void navigate({ pathname: '/team/fill', search: next === 'checklist' ? '?by=checklist' : '' });
      return;
    }
    setParams((prev) => {
      const solo = new URLSearchParams(prev);
      if (next === 'checklist') solo.set('by', 'checklist');
      else solo.delete('by');
      return solo;
    }, { replace: true });
  };

  // The toggle lives inside each view's filter panel. Compliance has no panel, so it keeps its own row.
  const switcher = <PeriodTabControl value={current} options={options} labels={LABELS} onChange={choose} className="w-full" fill />;
  return (
    <div className="flex flex-col gap-5">
      {current === 'person' && <FillHeatmapPage leading={switcher} viewLabel={LABELS[current]} />}
      {current === 'checklist' && (
        <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
          <ChecklistWeeklyReport leading={switcher} viewLabel={LABELS[current]} />
        </Suspense>
      )}
      {current === 'compliance' && (
        <>
          {switcher}
          <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
            <ChecklistComplianceBoard />
          </Suspense>
        </>
      )}
    </div>
  );
};
