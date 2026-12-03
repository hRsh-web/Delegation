import { StatePill } from './StatePill';

interface StateChipProps {
  active: boolean;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const StateChip = ({ active, label, className }: StateChipProps) => (
  <StatePill tone={active ? 'live' : 'off'} label={label ?? (active ? 'Active' : 'Inactive')} className={className} />
);
