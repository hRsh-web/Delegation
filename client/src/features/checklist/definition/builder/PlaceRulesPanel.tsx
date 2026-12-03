import { Ban, Camera, ImageUp, MapPin, Plus, X } from 'lucide-react';
import { Button, IconChip, ToggleChip } from '../../../../components';
import { useDepartmentsQuery, useStoresQuery } from '../../../tickets/hook';
import { useChecklistDefinitionsQuery } from '../../hook';
import type { PlaceRule, PlaceRuleSource } from '../../../../api/checklistDefinitions';
import type { ItemDraft } from '../ChecklistDefinitionItemDraftRow';

interface PlaceRulesPanelProps {
  draft: ItemDraft;
  onChange: (patch: Partial<ItemDraft>) => void;
}

interface Option { id: string; name: string }

const SOURCE_OPTIONS: { value: PlaceRuleSource; label: string; icon: typeof Camera }[] = [
  { value: 'GALLERY', label: 'Gallery', icon: ImageUp },
  { value: 'LIVE', label: 'Live photo', icon: Camera },
  { value: 'NA', label: 'N/A', icon: Ban },
];

const newRule = (): PlaceRule => ({ source: 'LIVE', checklistIds: [], storeIds: [], departmentIds: [] });

const toggled = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

const FilterRow = ({ label, allLabel, options, selected, onChange }: {
  label: string;
  allLabel: string;
  options: Option[];
  selected: string[];
  onChange: (next: string[]) => void;
}) => (
  <div className="flex flex-col gap-1.5">
    <span className="t-meta font-display font-semibold text-text-secondary">{label}</span>
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      <ToggleChip on={selected.length === 0} onClick={() => onChange([])}>{allLabel}</ToggleChip>
      {options.map((o) => (
        <ToggleChip key={o.id} on={selected.includes(o.id)} onClick={() => onChange(toggled(selected, o.id))}>{o.name}</ToggleChip>
      ))}
    </div>
  </div>
);

export const PlaceRulesPanel = ({ draft, onChange }: PlaceRulesPanelProps) => {
  const stores = useStoresQuery().data ?? [];
  const departments = useDepartmentsQuery().data ?? [];
  const checklists = useChecklistDefinitionsQuery({ isActive: true }).data?.pages.flatMap((page) => page.data) ?? [];
  const rules = draft.placeRules;

  const setRules = (next: PlaceRule[]) => onChange({ placeRules: next });
  const patchRule = (index: number, patch: Partial<PlaceRule>) =>
    setRules(rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)));

  return (
    <section aria-label="Rules by place for this question" className="flex flex-col gap-3 rounded-lg border border-border/60 bg-surface-hover/50 p-3 sm:p-3.5">
      <div className="flex items-center justify-between gap-2">
        <IconChip icon={MapPin} tone="bg-primary-600" label="Rules by place" />
        <Button variant="outline" size="sm" className="pointer-coarse:h-11" onClick={() => setRules([...rules, newRule()])}>
          <Plus size={14} aria-hidden />
          Add rule
        </Button>
      </div>

      {rules.length === 0 && (
        <p className="t-meta font-display text-text-muted">
          Every checklist uses this question&rsquo;s own settings. Add a rule to change the photo source or N/A for some checklists, stores or departments.
        </p>
      )}

      {rules.map((rule, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-md border border-border/60 bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <div role="group" aria-label={`Rule ${index + 1}: allow`} className="flex flex-wrap gap-1.5">
              {SOURCE_OPTIONS.map((opt) => (
                <ToggleChip key={opt.value} on={rule.source === opt.value} onClick={() => patchRule(index, { source: opt.value })}>
                  <opt.icon size={13} aria-hidden />
                  {opt.label}
                </ToggleChip>
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="size-7 px-0 pointer-coarse:size-11 rounded-full"
              aria-label={`Remove rule ${index + 1}`}
              onClick={() => setRules(rules.filter((_, i) => i !== index))}
            >
              <X size={14} aria-hidden />
            </Button>
          </div>

          <FilterRow
            label="Checklists"
            allLabel="All checklists"
            options={checklists.map((c) => ({ id: c.id, name: c.name }))}
            selected={rule.checklistIds}
            onChange={(next) => patchRule(index, { checklistIds: next })}
          />
          <FilterRow
            label="Stores"
            allLabel="All stores"
            options={stores.map((s) => ({ id: s.id, name: s.name }))}
            selected={rule.storeIds}
            onChange={(next) => patchRule(index, { storeIds: next })}
          />
          <FilterRow
            label="Departments"
            allLabel="All departments"
            options={departments.map((d) => ({ id: d.id, name: d.name }))}
            selected={rule.departmentIds}
            onChange={(next) => patchRule(index, { departmentIds: next })}
          />
        </div>
      ))}

      {rules.length > 0 && (
        <p className="t-meta font-display text-text-muted">
          The first rule that matches a place decides. Department means the checklist&rsquo;s assigned people. Rules apply to checklists generated after you save.
        </p>
      )}
    </section>
  );
};
