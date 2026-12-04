import { Segmented, ToggleChip } from '../../../components';
import type { RepeatDraft } from './repeatDraft';

const WEEK_NUMBERS = Array.from({ length: 53 }, (_, i) => i + 1);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toggleIn = (list: number[], value: number): number[] =>
  list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

type ScopeSwitchProps = {
  label: string;
  all: boolean;
  onAllChange: (all: boolean) => void;
  allLabel: string;
  pickLabel: string;
};

const ScopeSwitch = ({ label, all, onAllChange, allLabel, pickLabel }: ScopeSwitchProps) => (
  <Segmented<'all' | 'some'>
    label={label}
    value={all ? 'all' : 'some'}
    onChange={(next) => onAllChange(next === 'all')}
    options={[
      { value: 'all', label: allLabel },
      { value: 'some', label: pickLabel },
    ]}
  />
);

type RepeatScopeProps = {
  draft: RepeatDraft;
  onChange: (patch: Partial<RepeatDraft>) => void;
  disabled?: boolean;
};

/** Narrows a calendar repeat to chosen ISO weeks and/or months. "All" is the default and means no narrowing. */
export const RepeatScope = ({ draft, onChange, disabled }: RepeatScopeProps) => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <ScopeSwitch
        label="Weeks of the year"
        all={draft.allWeeks}
        onAllChange={(allWeeks) => onChange({ allWeeks })}
        allLabel="Every week"
        pickLabel="Pick weeks"
      />
      {!draft.allWeeks && (
        <div role="group" aria-label="Weeks of the year" className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(13,minmax(0,1fr))]">
          {WEEK_NUMBERS.map((week) => (
            <ToggleChip
              key={week}
              on={draft.weeks.includes(week)}
              disabled={disabled}
              onClick={() => onChange({ weeks: toggleIn(draft.weeks, week) })}
              className="min-w-0 justify-center px-0 tabular-nums"
            >
              {week}
            </ToggleChip>
          ))}
        </div>
      )}
    </div>

    <div className="flex flex-col gap-2">
      <ScopeSwitch
        label="Months of the year"
        all={draft.allMonths}
        onAllChange={(allMonths) => onChange({ allMonths })}
        allLabel="Every month"
        pickLabel="Pick months"
      />
      {!draft.allMonths && (
        <div role="group" aria-label="Months of the year" className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
          {MONTHS.map((name, index) => (
            <ToggleChip
              key={name}
              on={draft.months.includes(index + 1)}
              disabled={disabled}
              onClick={() => onChange({ months: toggleIn(draft.months, index + 1) })}
              className="justify-center px-0"
            >
              {name}
            </ToggleChip>
          ))}
        </div>
      )}
    </div>
  </div>
);
