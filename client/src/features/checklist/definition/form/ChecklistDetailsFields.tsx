import { Type, AlignLeft, Palette, Eye, ListFilter } from 'lucide-react';
import { Input, Textarea } from '../../../../components';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DETAIL_HEADING_CLASS } from '../../../tasks/taskFormFieldStyles';
import { CHECKLIST_ICON_MAP, CHECKLIST_ICON_KEYS } from '../checklistIconMap';
import { onRadioKeyDown } from '../builder/radioGroupKeys';
import { BuilderSection } from '../builder/BuilderSection';
import type { ChecklistIcon } from '../../../../api/checklistDefinitions';

interface ChecklistDetailsFieldsProps {
  name: string;
  onNameChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  icon: ChecklistIcon;
  onIconChange: (value: ChecklistIcon) => void;
}

const QUIET_FIELD_CLASS = 'font-display border-transparent bg-surface-hover/50 hover:bg-surface-hover focus:bg-surface';

const SUGGESTIONS: { name: string; icon: ChecklistIcon; label: string }[] = [
  { name: 'Store opening check', icon: 'sun', label: 'Opening' },
  { name: 'Store closing check', icon: 'moon', label: 'Closing' },
  { name: 'Cash handover', icon: 'banknote', label: 'Cash' },
  { name: 'Showcase and display check', icon: 'gem', label: 'Display' },
  { name: 'Cleaning round', icon: 'sparkles', label: 'Cleaning' },
  { name: 'Keys and locks check', icon: 'key', label: 'Keys' },
  { name: 'Stock and delivery check', icon: 'package', label: 'Stock' },
];

const NAME_FIELD_CLASS = `${QUIET_FIELD_CLASS} pr-14`;

export const ChecklistDetailsFields = ({
  name,
  onNameChange,
  description,
  onDescriptionChange,
  icon,
  onIconChange,
}: ChecklistDetailsFieldsProps) => {
  const PreviewIcon = CHECKLIST_ICON_MAP[icon];
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] sm:gap-5">
      <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
        <BuilderSection icon={Type} title="Name and description" hint="What your team will see on their checklist list.">
        <div className="flex flex-col gap-2">
          <Input
            id="checklist-name"
            label={<>Name <span className="text-danger">*</span></>}
            icon={Type}
            labelClassName={DETAIL_HEADING_CLASS}
            placeholder="e.g. Store opening check"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            maxLength={191}
            className={NAME_FIELD_CLASS}
            autoFocus
            suffix={(
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="Name ideas"
                    title="Name ideas"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-surface text-text-secondary outline-none transition-colors duration-150 hover:border-sky-brand/60 hover:text-sky-brand-text focus-visible:ring-2 focus-visible:ring-sky-brand/40 data-[state=open]:border-sky-brand/60 data-[state=open]:bg-sky-brand/10 data-[state=open]:text-sky-brand-text pointer-coarse:size-11"
                  >
                    <ListFilter size={16} aria-hidden="true" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="t-meta font-display font-bold uppercase tracking-wide text-text-muted">Name ideas</DropdownMenuLabel>
                  {SUGGESTIONS.map((s) => {
                    const SuggestionIcon = CHECKLIST_ICON_MAP[s.icon];
                    return (
                      <DropdownMenuItem key={s.name} onSelect={() => { onNameChange(s.name); onIconChange(s.icon); }} className="min-h-10 gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sky-brand/10 text-sky-brand-text" aria-hidden="true">
                          <SuggestionIcon size={14} />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="t-card font-display font-semibold text-text">{s.label}</span>
                          <span className="truncate t-meta text-text-muted">{s.name}</span>
                        </span>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          />
          <span className="self-end t-meta font-display tabular-nums text-text-light">{name.length}/191</span>
        </div>

        <Textarea
          id="checklist-description"
          label="Description"
          icon={AlignLeft}
          labelClassName={DETAIL_HEADING_CLASS}
          rows={3}
          placeholder="What it's for, and anything staff should know before they start"
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          className={QUIET_FIELD_CLASS}
        />
        </BuilderSection>

        <BuilderSection icon={Palette} title="Icon" hint="Shows on the checklist card and in the app.">
        <div className="flex flex-col gap-2">
          <div role="radiogroup" aria-label="Checklist icon" className="grid grid-cols-7 gap-2 sm:max-w-md">
            {CHECKLIST_ICON_KEYS.map((key, index) => {
              const Icon = CHECKLIST_ICON_MAP[key];
              const isSelected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={`Use ${key} icon`}
                  title={key}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onIconChange(key)}
                  onKeyDown={(e) => onRadioKeyDown(e, index, CHECKLIST_ICON_KEYS.length, (next) => onIconChange(CHECKLIST_ICON_KEYS[next]))}
                  className={`flex aspect-square min-h-9 items-center justify-center rounded-xl border cursor-pointer transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${
                    isSelected
                      ? 'border-transparent bg-sky-brand text-sky-brand-ink'
                      : 'border-border/70 bg-surface text-text-muted hover:border-primary-400 hover:text-text'
                  }`}
                >
                  <Icon size={18} strokeWidth={isSelected ? 2.5 : 2} />
                </button>
              );
            })}
          </div>
        </div>
        </BuilderSection>
      </div>

      <aside aria-label="Preview" className="lg:sticky lg:top-4">
        <BuilderSection icon={Eye} title="How it will look" hint="Updates as you type.">
          <div className="overflow-hidden rounded-xl border border-border/60 bg-surface">
            <div className="h-12 bg-linear-to-br from-primary-500/20 via-primary-500/10 to-transparent" aria-hidden="true" />
            <div className="-mt-6 flex flex-col gap-3 px-4 pb-4">
              <span className="flex size-12 items-center justify-center rounded-2xl border-4 border-surface bg-sky-brand text-sky-brand-ink" aria-hidden="true">
                <PreviewIcon size={22} strokeWidth={2.25} />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="t-card font-display font-bold leading-snug text-text line-clamp-2">{name.trim() || 'Your checklist name'}</p>
                <p className="t-meta font-display text-text-muted line-clamp-2">{description.trim() || 'Your description shows here.'}</p>
              </div>
            </div>
          </div>
        </BuilderSection>
      </aside>
    </div>
  );
};
