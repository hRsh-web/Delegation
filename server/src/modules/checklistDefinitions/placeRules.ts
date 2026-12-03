import type { PlaceRule } from "../../db/schema/checklistDefinition.js";

export type PlaceContext = {
    definitionId: string;
    storeId: string;
    /** Departments of the people this run is for (the checklist's assignees). */
    departmentIds: readonly string[];
};

const hasAll = (filter: readonly string[]) => filter.length === 0;

export const placeRuleMatches = (rule: PlaceRule, ctx: PlaceContext): boolean =>
    (hasAll(rule.checklistIds) || rule.checklistIds.includes(ctx.definitionId))
    && (hasAll(rule.storeIds) || rule.storeIds.includes(ctx.storeId))
    && (hasAll(rule.departmentIds) || ctx.departmentIds.some((id) => rule.departmentIds.includes(id)));

/** The first rule whose filters all match decides the place; no match keeps the question's own settings. */
export const applyPlaceRules = <T extends { requiresLivePhoto: boolean; allowNotApplicable: boolean; placeRules: PlaceRule[] | null }>(
    item: T,
    ctx: PlaceContext,
): T => {
    const rule = item.placeRules?.find((r) => placeRuleMatches(r, ctx));
    if (!rule) return item;
    if (rule.source === "GALLERY") return { ...item, requiresLivePhoto: false };
    if (rule.source === "LIVE") return { ...item, requiresLivePhoto: true };
    return { ...item, allowNotApplicable: true };
};
