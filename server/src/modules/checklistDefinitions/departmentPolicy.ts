export type DepartmentPolicy = { naAllowed: boolean; galleryAllowed: boolean };

/**
 * A department's checklist switches: "N/A allowed" lets staff mark any question not applicable
 * (photo or not), and "gallery allowed" lets them upload a photo instead of taking a live one.
 */
export const applyDepartmentPolicy = <T extends { requiresLivePhoto: boolean; allowNotApplicable: boolean }>(
    item: T,
    policy: DepartmentPolicy,
): T => ({
    ...item,
    requiresLivePhoto: policy.galleryAllowed ? false : item.requiresLivePhoto,
    allowNotApplicable: policy.naAllowed ? true : item.allowNotApplicable,
});
