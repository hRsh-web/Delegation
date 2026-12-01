import { memo } from 'react';
import { ApprovalSection } from './ApprovalSection';
import { useNavigate } from 'react-router';
import { InlineError } from '../../components/inlineError';
import { useOrgToday } from '../checklist/useOrgToday';
import { useTeamApprovals } from '../attention/useAttention';
import { formatDuration } from '../admin/analytics/analyticsDisplay';
import { StatusFigureStats, type StatusFigureItem } from './StatusFigureStats';
import { usePcApprovalBuckets } from '../pc/usePcApprovalBuckets';
import { FAIR_FROM } from '../../lib/scoreBands';
import { useApprovalSources } from './useApprovalSources';
import { windowFor } from './scorePeriods';
import { orgDayWindow } from './scoreDrill';

export type ApprovalBucket = 'all' | 'late' | 'fresh';
export type ApprovalKind = 'ticket' | 'delegation' | 'checklist';
type ApprovalFigure = 'pending' | 'delayed' | 'new' | 'ontime';

const KIND_TITLE: Record<ApprovalKind | 'all', string> = {
  all: 'Waiting for your decision',
  ticket: 'Tickets waiting for your decision',
  delegation: 'Delegations waiting for your decision',
  checklist: 'Checklists waiting for your decision',
};

interface ApprovalStatsStripProps {
  kind?: ApprovalKind | 'all';
  bucket?: ApprovalBucket;
  onBucket?: (bucket: ApprovalBucket) => void;
}

export const ApprovalStatsStrip = memo(({ kind = 'all', bucket = 'all', onBucket }: ApprovalStatsStripProps) => {
  const today = useOrgToday();
  const win = windowFor('week', 0, today);
  const to = win.to > today ? today : win.to;
  const { start, end } = orgDayWindow(win.from, to);
  const query = useTeamApprovals(start, end);
  const data = query.data;
  const loading = query.isPending;
  const { queueHref } = useApprovalSources();
  const buckets = usePcApprovalBuckets();
  const navigate = useNavigate();
  const toQueue = queueHref ?? undefined;

  if (query.isError && !data) {
    return (
      <div className="px-4 py-3 sm:px-5 border-b border-border/40">
        <InlineError message="Couldn't load the approval figures." onRetry={() => void query.refetch()} />
      </div>
    );
  }

  const rate = data?.rate ?? null;
  const avg = data?.avgDecisionHours ?? null;
  const { pending, old, fresh } = kind === 'all' ? buckets.total : buckets[kind];
  const scope = kind === 'all' ? '' : ' of this type';
  const pick = (next: ApprovalBucket) => (onBucket ? () => onBucket(bucket === next ? 'all' : next) : toQueue ? () => navigate(toQueue) : undefined);
  const actions: Partial<Record<ApprovalFigure, () => void>> = {
    pending: pick('all'),
    delayed: pick('late'),
    new: pick('fresh'),
    ontime: toQueue ? () => navigate(toQueue) : undefined,
  };
  const items: StatusFigureItem<ApprovalFigure>[] = [
    { key: 'pending', kind: 'pending', label: 'Pending', note: pending === 0 ? 'All decided' : 'Waiting for you', help: `Everything handed in${scope} that is still waiting for your decision. Tap to show them all.` },
    { key: 'delayed', kind: 'late', label: 'Delayed', note: old === 0 ? 'None late' : 'Over 24 hours', help: `Waiting items${scope} that have passed the 24 hour limit. Tap to show only these.` },
    { key: 'new', kind: 'due', label: 'New', note: 'Under 24 hours', help: `Items${scope} that arrived in the last 24 hours. Tap to show only these.` },
    { key: 'ontime', kind: 'completed', label: 'On time', note: 'This week, all types', help: `Share of this week's decisions made within 24 hours.${avg === null ? '' : ` Average decision time ${formatDuration(avg)}.`}` },
  ];
  const active = bucket === 'late' ? 'delayed' : bucket === 'fresh' ? 'new' : null;

  return (
    <ApprovalSection title={KIND_TITLE[kind]} className="@container">
      <StatusFigureStats
        items={items}
        counts={{ pending, delayed: old, new: fresh, ontime: 0 }}
        display={{ ontime: rate === null ? '-' : `${Math.round(rate)}%` }}
        alerts={{ delayed: old > 0, ontime: rate !== null && rate < FAIR_FROM }}
        active={active}
        onToggle={(key) => actions[key]?.()}
        isLoading={loading || buckets.approvals.isPending}
        label="Approval figures"
      />
    </ApprovalSection>
  );
});
ApprovalStatsStrip.displayName = 'ApprovalStatsStrip';
