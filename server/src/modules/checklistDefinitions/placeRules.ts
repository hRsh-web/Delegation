import type { PlaceRule } from "../../db/schema/checklistDefinition.js";

export type PlaceContext = {
    definitionId: string;
    storeId: string;
    /** Departments of the people this run is for (the checklist's assignees). */
    departmentIds: readonly string[];
    /** Department-wide switches, from any of the run's departments. */
    policy?: DepartmentPolicy;
};

export type DepartmentPolicy = { naAllowed: boolean; galleryAllowed: boolean };

const hasAll = (filter: readonly string[]) => filter.length === 0;

export const placeRuleMatches = (rule: PlaceRule, ctx: PlaceContext): boolean =>
    (hasAll(rule.checklistIds) || rule.checklistIds.includes(ctx.definitionId))
    && (hasAll(rule.storeIds) || rule.storeIds.includes(ctx.storeId))
    && (hasAll(rule.departmentIds) || ctx.departmentIds.some((id) => rule.departmentIds.includes(id)));

/**
 * Question rules win first. Where none matches, a department switch applies: N/A allowed or gallery
 * photos allowed. Otherwise the question keeps its own settings.
 */
export const applyPlaceRules = <T extends { requiresLivePhoto: boolean; allowNotApplicable: boolean; placeRules: PlaceRule[] | null }>(
    item: T,
    ctx: PlaceContext,
): T => {
    const rule = item.placeRules?.find((r) => placeRuleMatches(r, ctx));
    if (rule) {
        if (rule.source === "GALLERY") return { ...item, requiresLivePhoto: false };
        if (rule.source === "LIVE") return { ...item, requiresLivePhoto: true };
        return { ...item, allowNotApplicable: true };
    }
    const policy = ctx.policy;
    if (!policy?.naAllowed && !policy?.galleryAllowed) return item;
    return {
        ...item,
        requiresLivePhoto: policy.galleryAllowed ? false : item.requiresLivePhoto,
        allowNotApplicable: policy.naAllowed ? true : item.allowNotApplicable,
    };
};
