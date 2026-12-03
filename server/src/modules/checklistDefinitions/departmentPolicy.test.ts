import { describe, expect, it } from "vitest";
import { applyDepartmentPolicy } from "./departmentPolicy.js";

const question = (patch: Partial<{ requiresLivePhoto: boolean; allowNotApplicable: boolean }> = {}) => ({
    requiresLivePhoto: true,
    allowNotApplicable: false,
    ...patch,
});

describe("applyDepartmentPolicy", () => {
    it("allows N/A and gallery photos when both switches are on", () => {
        const out = applyDepartmentPolicy(question(), { naAllowed: true, galleryAllowed: true });
        expect(out).toEqual({ requiresLivePhoto: false, allowNotApplicable: true });
    });

    it("leaves a setting alone when its switch is off", () => {
        const out = applyDepartmentPolicy(question(), { naAllowed: true, galleryAllowed: false });
        expect(out).toEqual({ requiresLivePhoto: true, allowNotApplicable: true });
    });

    it("gives a question that has no photo the N/A button too", () => {
        const out = applyDepartmentPolicy(question({ requiresLivePhoto: false }), { naAllowed: true, galleryAllowed: true });
        expect(out.allowNotApplicable).toBe(true);
    });
});
