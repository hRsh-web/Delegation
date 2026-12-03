import { describe, expect, it } from "vitest";
import { applyPlaceRules, placeRuleMatches } from "./placeRules.js";
import type { PlaceRule } from "../../db/schema/checklistDefinition.js";

const place = { definitionId: "def-1", storeId: "store-1", departmentIds: ["dept-a"] };
const rule = (patch: Partial<PlaceRule> & Pick<PlaceRule, "source">): PlaceRule => ({ checklistIds: [], storeIds: [], departmentIds: [], ...patch });
const question = (patch: Partial<{ requiresLivePhoto: boolean; allowNotApplicable: boolean; placeRules: PlaceRule[] | null }> = {}) => ({
    requiresLivePhoto: false,
    allowNotApplicable: false,
    placeRules: null,
    ...patch,
});

describe("placeRuleMatches", () => {
    it("matches everywhere when every filter is empty", () => {
        expect(placeRuleMatches(rule({ source: "LIVE" }), place)).toBe(true);
    });

    it("requires every filter that is set to match", () => {
        expect(placeRuleMatches(rule({ source: "LIVE", storeIds: ["store-2"] }), place)).toBe(false);
        expect(placeRuleMatches(rule({ source: "LIVE", storeIds: ["store-1"], checklistIds: ["def-1"] }), place)).toBe(true);
        expect(placeRuleMatches(rule({ source: "LIVE", checklistIds: ["other"] }), place)).toBe(false);
    });

    it("matches a department when any of the people's departments is chosen", () => {
        expect(placeRuleMatches(rule({ source: "NA", departmentIds: ["dept-b", "dept-a"] }), place)).toBe(true);
        expect(placeRuleMatches(rule({ source: "NA", departmentIds: ["dept-b"] }), place)).toBe(false);
        expect(placeRuleMatches(rule({ source: "NA", departmentIds: ["dept-b"] }), { ...place, departmentIds: [] })).toBe(false);
    });
});

describe("applyPlaceRules", () => {
    it("keeps the question's own settings when no rule matches", () => {
        const item = question({ requiresLivePhoto: true, placeRules: [rule({ source: "GALLERY", storeIds: ["store-2"] })] });
        expect(applyPlaceRules(item, place)).toBe(item);
    });

    it("switches to gallery or live photo for the matched place", () => {
        expect(applyPlaceRules(question({ requiresLivePhoto: true, placeRules: [rule({ source: "GALLERY" })] }), place).requiresLivePhoto).toBe(false);
        expect(applyPlaceRules(question({ placeRules: [rule({ source: "LIVE" })] }), place).requiresLivePhoto).toBe(true);
    });

    it("allows not applicable for the matched place without touching the photo source", () => {
        const out = applyPlaceRules(question({ requiresLivePhoto: true, placeRules: [rule({ source: "NA" })] }), place);
        expect(out.allowNotApplicable).toBe(true);
        expect(out.requiresLivePhoto).toBe(true);
    });

    it("uses the first matching rule only", () => {
        const out = applyPlaceRules(question({
            placeRules: [rule({ source: "LIVE", storeIds: ["store-1"] }), rule({ source: "GALLERY" })],
        }), place);
        expect(out.requiresLivePhoto).toBe(true);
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
        const out = applyPlaceRules(question({ placeRules: [rule({ source: "LIVE", storeIds: ["store-1"] })] }), withPolicy);
        expect(out.requiresLivePhoto).toBe(true);
    });
});
