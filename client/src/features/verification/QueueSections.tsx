import { memo } from 'react';
import { SECTION_LOOK, ALL_LOOK, type QueueSection } from './sectionLook';
import type { QueueTab } from './verificationModel';
import type { SectionStats } from './sectionStats';
import { StatusFigureStats, type StatusFigureItem } from '../dashboard/StatusFigureStats';

interface QueueSectionsProps {
  tab: QueueTab;
  loading: boolean;
  stats: Record<QueueSection, SectionStats>;
  total: number;
  failed: Record<QueueSection, boolean>;
  onRetry: () => void;
  onChange: (tab: QueueTab) => void;
}

const SECTIONS: QueueSection[] = ['checklists', 'tickets', 'delegations'];

const noteFor = (count: number, late: number) => (count === 0 ? 'Nothing waiting' : late > 0 ? `${late} over 24h` : 'All on time');

const sectionTone = (section: QueueSection) => ({
  icon: SECTION_LOOK[section].icon,
  tile: SECTION_LOOK[section].tone,
  selected: SECTION_LOOK[section].soft,
});

export const QueueSections = memo(function QueueSections({ tab, loading, stats, total, failed, onRetry, onChange }: QueueSectionsProps) {
  const everythingLate = SECTIONS.reduce((n, s) => n + stats[s].late, 0);
  const anyFailed = SECTIONS.some((s) => failed[s]);

  const items: StatusFigureItem<QueueTab>[] = [
    {
      key: 'all',
      kind: 'total',
      tone: { icon: ALL_LOOK.icon, tile: 'bg-text-muted', selected: 'border-primary-500/45 bg-primary-500/[0.06]' },
      label: 'Everything',
      short: 'All',
      note: anyFailed ? 'Some did not load' : noteFor(total, everythingLate),
      help: 'Everything waiting for your review. Late means waiting more than 24 hours.',
    },
    ...SECTIONS.map((section): StatusFigureItem<QueueTab> => ({
      key: section,
      kind: 'pending',
      tone: sectionTone(section),
      label: SECTION_LOOK[section].label,
      short: section === 'delegations' ? 'Tasks' : section === 'checklists' ? 'Checklist' : undefined,
      note: noteFor(stats[section].count, stats[section].late),
      help: `${SECTION_LOOK[section].label} waiting for review. Tap to show only these, tap again to show everything.`,
    })),
  ];

  const counts: Record<QueueTab, number> = {
    all: total,
    checklists: stats.checklists.count,
    tickets: stats.tickets.count,
    delegations: stats.delegations.count,
  };
  const alerts: Partial<Record<QueueTab, boolean>> = {
    all: everythingLate > 0 || anyFailed,
    checklists: stats.checklists.late > 0,
    tickets: stats.tickets.late > 0,
    delegations: stats.delegations.late > 0,
  };

  return (
    <nav aria-label="Review sections">
      <StatusFigureStats
        items={items}
        counts={counts}
        alerts={alerts}
        active={tab}
        onToggle={(key) => onChange(key === tab && key !== 'all' ? 'all' : key)}
        isLoading={loading}
        error={anyFailed}
        onRetry={anyFailed ? onRetry : undefined}
        label="Review sections"
        phoneDense
      />
    </nav>
  );
});
