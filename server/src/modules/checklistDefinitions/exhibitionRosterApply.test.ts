import { describe, expect, it } from "vitest"
import { applyExhibitionRosterSchema, exhibitionRosterQuerySchema } from "./checklistDefinition.validation.js"

const range = { start: "2026-12-02", end: "2026-12-05", location: "Ghumarwin", venue: "Jagan Place", venueClass: "C" }

describe("applyExhibitionRosterSchema", () => {
    it("accepts a roster for some stores", () => {
        expect(applyExhibitionRosterSchema.safeParse({ storeIds: ["s1"], exhibitionRanges: [range] }).success).toBe(true)
    })
    it("needs a store and at least one exhibition", () => {
        expect(applyExhibitionRosterSchema.safeParse({ storeIds: [], exhibitionRanges: [range] }).success).toBe(false)
        expect(applyExhibitionRosterSchema.safeParse({ storeIds: ["s1"], exhibitionRanges: [] }).success).toBe(false)
    })
    it("rejects a roster whose exhibitions overlap", () => {
        const overlapping = [range, { ...range, start: "2026-12-04", end: "2026-12-08" }]
        expect(applyExhibitionRosterSchema.safeParse({ storeIds: ["s1"], exhibitionRanges: overlapping }).success).toBe(false)
    })
})

describe("exhibitionRosterQuerySchema", () => {
    it("splits the store list", () => {
        expect(exhibitionRosterQuerySchema.parse({ storeIds: "a, b,,c" }).storeIds).toEqual(["a", "b", "c"])
    })
})
