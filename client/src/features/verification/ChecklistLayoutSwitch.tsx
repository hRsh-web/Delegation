import { Segmented } from '../../components';
import { LAYOUT_OPTIONS, type ChecklistQueueLayout } from './checklistQueueLayout';

interface ChecklistLayoutSwitchProps {
  layout: ChecklistQueueLayout;
  onChange: (layout: ChecklistQueueLayout) => void;
  /** Table only applies to checklists, so it is offered only when checklists are on screen. */
  attentionAvailable: boolean;
}

/** Cards, list or table for the checklist section. It lives in that section's header, not the shared toolbar. */
export const ChecklistLayoutSwitch = ({ layout, onChange, attentionAvailable }: ChecklistLayoutSwitchProps) => (
  <div className="hidden md:block">
  <Segmented
    label="Checklist layout"
    iconOnlyOnMobile
    options={LAYOUT_OPTIONS.filter((o) => o.value !== 'table' || attentionAvailable).map((o) => ({ value: o.value, label: o.label, icon: <o.icon size={13} aria-hidden /> }))}
    value={layout === 'table' && !attentionAvailable ? 'list' : layout}
    onChange={onChange}
  />
  </div>
);
