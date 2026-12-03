import type { PlaceRule, PlaceRuleSource } from "../../db/schema/checklistDefinition.js";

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

/**
 * `sources` for a rule, tolerating rows written before multi-select shipped: those stored a single
 * `source` string instead of a `sources` array. Keeps every other call site free of that distinction.
 */
export const ruleSources = (rule: PlaceRule & { source?: PlaceRuleSource }): PlaceRuleSource[] =>
    rule.sources ?? (rule.source ? [rule.source] : []);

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
        const sources = ruleSources(rule);
        const next = { ...item };
        if (sources.includes("GALLERY")) next.requiresLivePhoto = false;
        else if (sources.includes("LIVE")) next.requiresLivePhoto = true;
        if (sources.includes("NA")) next.allowNotApplicable = true;
        return next;
    }
    const policy = ctx.policy;
    if (!policy?.naAllowed && !policy?.galleryAllowed) return item;
    return {
        ...item,
        requiresLivePhoto: policy.galleryAllowed ? false : item.requiresLivePhoto,
        allowNotApplicable: policy.naAllowed ? true : item.allowNotApplicable,
    };
};
