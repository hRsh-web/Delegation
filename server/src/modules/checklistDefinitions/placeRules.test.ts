import { describe, expect, it } from "vitest";
import { applyPlaceRules, placeRuleMatches } from "./placeRules.js";
import type { PlaceRule } from "../../db/schema/checklistDefinition.js";

const place = { definitionId: "def-1", storeId: "store-1", departmentIds: ["dept-a"] };
const rule = (patch: Partial<PlaceRule> & Pick<PlaceRule, "sources">): PlaceRule => ({ checklistIds: [], storeIds: [], departmentIds: [], ...patch });
const question = (patch: Partial<{ requiresLivePhoto: boolean; allowNotApplicable: boolean; placeRules: PlaceRule[] | null; requiredImageCount: number }> = {}) => ({
    requiresLivePhoto: false,
    allowNotApplicable: false,
    placeRules: null,
    ...patch,
});

describe("placeRuleMatches", () => {
    it("matches everywhere when every filter is empty", () => {
        expect(placeRuleMatches(rule({ sources: ["LIVE"] }), place)).toBe(true);
    });

    it("requires every filter that is set to match", () => {
        expect(placeRuleMatches(rule({ sources: ["LIVE"], storeIds: ["store-2"] }), place)).toBe(false);
        expect(placeRuleMatches(rule({ sources: ["LIVE"], storeIds: ["store-1"], checklistIds: ["def-1"] }), place)).toBe(true);
        expect(placeRuleMatches(rule({ sources: ["LIVE"], checklistIds: ["other"] }), place)).toBe(false);
    });

    it("matches a department when any of the people's departments is chosen", () => {
        expect(placeRuleMatches(rule({ sources: ["NA"], departmentIds: ["dept-b", "dept-a"] }), place)).toBe(true);
        expect(placeRuleMatches(rule({ sources: ["NA"], departmentIds: ["dept-b"] }), place)).toBe(false);
        expect(placeRuleMatches(rule({ sources: ["NA"], departmentIds: ["dept-b"] }), { ...place, departmentIds: [] })).toBe(false);
    });
});

describe("applyPlaceRules", () => {
    it("keeps the question's own settings when no rule matches", () => {
        const item = question({ requiresLivePhoto: true, placeRules: [rule({ sources: ["GALLERY"], storeIds: ["store-2"] })] });
        expect(applyPlaceRules(item, place)).toBe(item);
    });

    it("switches to gallery or live photo for the matched place", () => {
        expect(applyPlaceRules(question({ requiresLivePhoto: true, placeRules: [rule({ sources: ["GALLERY"] })] }), place).requiresLivePhoto).toBe(false);
        expect(applyPlaceRules(question({ placeRules: [rule({ sources: ["LIVE"] })] }), place).requiresLivePhoto).toBe(true);
    });

    it("allows not applicable for the matched place without touching the photo source", () => {
        const out = applyPlaceRules(question({ requiresLivePhoto: true, placeRules: [rule({ sources: ["NA"] })] }), place);
        expect(out.allowNotApplicable).toBe(true);
        expect(out.requiresLivePhoto).toBe(true);
    });

    it("applies both a photo source and N/A from the same rule", () => {
        const out = applyPlaceRules(question({ requiresLivePhoto: true, placeRules: [rule({ sources: ["GALLERY", "NA"] })] }), place);
        expect(out.requiresLivePhoto).toBe(false);
        expect(out.allowNotApplicable).toBe(true);
    });

    it("uses the first matching rule only", () => {
        const out = applyPlaceRules(question({
            placeRules: [rule({ sources: ["LIVE"], storeIds: ["store-1"] }), rule({ sources: ["GALLERY"] })],
        }), place);
        expect(out.requiresLivePhoto).toBe(true);
    });

    it("falls back to a legacy single-source row with no sources array", () => {
        const legacyRule = { checklistIds: [], storeIds: [], departmentIds: [], source: "LIVE" } as unknown as PlaceRule;
        expect(applyPlaceRules(question({ placeRules: [legacyRule] }), place).requiresLivePhoto).toBe(true);
    });
});

describe("department switches", () => {
    const withPolicy = { ...place, policy: { naAllowed: true, galleryAllowed: true } };

    it("allows N/A and gallery photos everywhere when the department switches are on", () => {
        const out = applyPlaceRules(question({ requiresLivePhoto: true }), withPolicy);
        expect(out.allowNotApplicable).toBe(true);
        expect(out.requiresLivePhoto).toBe(false);
    });

    it("leaves a switch alone when it is off", () => {
        const out = applyPlaceRules(question({ requiresLivePhoto: true }), { ...place, policy: { naAllowed: true, galleryAllowed: false } });
        expect(out.allowNotApplicable).toBe(true);
        expect(out.requiresLivePhoto).toBe(true);
    });

    it("lets a matching question rule override the department switch", () => {
        const out = applyPlaceRules(question({ placeRules: [rule({ sources: ["LIVE"], storeIds: ["store-1"] })] }), withPolicy);
        expect(out.requiresLivePhoto).toBe(true);
    });
});

describe("merchandiser: N/A on every question, gallery on photo questions", () => {
    const merchandiser = { ...place, departmentIds: ["merch"] };
    const merchRule = rule({ sources: ["GALLERY", "NA"], departmentIds: ["merch"] });
    const noPhoto = { requiredImageCount: 0 };
    const photo = { requiredImageCount: 1 };

    it("a Gallery + N/A rule gives a no-photo question the N/A button", () => {
        const out = applyPlaceRules(question({ ...noPhoto, placeRules: [merchRule] }), merchandiser);
        expect(out.allowNotApplicable).toBe(true);
    });

    it("the same rule gives a photo question gallery upload plus N/A", () => {
        const out = applyPlaceRules(question({ ...photo, requiresLivePhoto: true, placeRules: [merchRule] }), merchandiser);
        expect(out.requiresLivePhoto).toBe(false);
        expect(out.allowNotApplicable).toBe(true);
    });

    it("leaves other departments on the question's own setting", () => {
        const out = applyPlaceRules(question({ ...photo, requiresLivePhoto: true, placeRules: [merchRule] }), place);
        expect(out.requiresLivePhoto).toBe(true);
        expect(out.allowNotApplicable).toBe(false);
    });

    it("the department's two switches give the same result with no rules at all", () => {
        const policy = { naAllowed: true, galleryAllowed: true };
        expect(applyPlaceRules(question({ ...noPhoto }), { ...merchandiser, policy }).allowNotApplicable).toBe(true);
        const withPhoto = applyPlaceRules(question({ ...photo, requiresLivePhoto: true }), { ...merchandiser, policy });
        expect(withPhoto.requiresLivePhoto).toBe(false);
        expect(withPhoto.allowNotApplicable).toBe(true);
    });
});
