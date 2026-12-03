import { StatePill } from '../../../components';
import { STATE_LABEL, type DefinitionState } from './definitionState';

/** The shared state pill, labelled for a checklist: Active, Paused or Draft. */
export const DefinitionStatePill = ({ state, className }: { state: DefinitionState; className?: string }) => (
  <StatePill tone={state === 'live' ? 'live' : state} label={STATE_LABEL[state]} className={className} />
);
