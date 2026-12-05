import { lazy, Suspense, useEffect } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { Skeleton } from '../../components';
import { ADMIN_AREA_ROLES } from '../../api/auth';
import { useAuth } from '../../context/AuthContext';
import { PeriodTabControl } from '../dashboard/PeriodTabControl';
import { useCloseFilterPanel } from './filterPanelContext';
import { FillHeatmapPage } from './FillHeatmapPage';

// Import the modules directly, not the checklist barrel: the barrel drags in the builder and the run detail (~400 KB) that this page never shows.
const loadWeeklyReport = () => import('../checklist/instance/ChecklistWeeklyReport');
const loadComplianceBoard = () => import('../checklist/instance/ChecklistComplianceBoard');
const ChecklistWeeklyReport = lazy(() => loadWeeklyReport().then((m) => ({ default: m.ChecklistWeeklyReport })));
const ChecklistComplianceBoard = lazy(() => loadComplianceBoard().then((m) => ({ default: m.ChecklistComplianceBoard })));

type FillTab = 'person' | 'checklist' | 'compliance';

const LABELS: Record<FillTab, string> = { person: 'By person', checklist: 'By checklist', compliance: 'Compliance' };

const CHECKLIST_PERIODS = ['week', 'month'] as const;
type ChecklistPeriod = (typeof CHECKLIST_PERIODS)[number];
const PERIOD_LABELS: Record<ChecklistPeriod, string> = { week: 'Weekly', month: 'Monthly' };

// The view switch lives inside each filter panel and closes it on a pick. Compliance has no panel, so there it just switches.
const ViewSwitcher = ({ value, options, onChoose }: { value: FillTab; options: readonly FillTab[]; onChoose: (next: FillTab) => void }) => {
  const close = useCloseFilterPanel();
  return <PeriodTabControl value={value} options={options} labels={LABELS} onChange={(next) => { onChoose(next); close(); }} className="w-full" fill />;
};

// By person and By checklist share one page. The grouping lives in `?by=checklist`, so switching
// swaps the body in place and never changes the page. Compliance keeps its own route.
export const FillHub = ({ tab }: { tab?: 'compliance' }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  // Load the other view's code now, so switching never waits on it.
  useEffect(() => { void loadWeeklyReport(); void loadComplianceBoard(); }, []);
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
  const switcher = <ViewSwitcher value={current} options={options} onChoose={choose} />;
  const checklistPeriod: ChecklistPeriod = params.get('period') === 'month' ? 'month' : 'week';
  const choosePeriod = (next: ChecklistPeriod) => setParams((prev) => {
    const solo = new URLSearchParams(prev);
    solo.set('period', next);
    solo.set('offset', '0');
    return solo;
  }, { replace: true });
  return (
    <div key={current} className="flex flex-col gap-5 animate-in fade-in duration-150 motion-reduce:animate-none">
      {current === 'person' && <FillHeatmapPage leading={switcher} />}
      {current === 'checklist' && (
        <>
          <PeriodTabControl value={checklistPeriod} options={CHECKLIST_PERIODS} labels={PERIOD_LABELS} onChange={choosePeriod} className="w-full" fill />
          <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
            <ChecklistWeeklyReport leading={switcher} />
          </Suspense>
        </>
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
