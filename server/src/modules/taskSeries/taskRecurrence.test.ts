import { describe, expect, it } from "vitest"
import {
    describeRecurrence,
    dueInstant,
    isoWeekOf,
    isoWeekday,
    occurrenceDates,
    plannedOccurrences,
    recurrenceRuleSchema,
    timeOfDayAt,
    type RecurrenceRule,
} from "./taskRecurrence.js"

const IST = 330

const parse = (input: unknown): RecurrenceRule => recurrenceRuleSchema.parse(input)

describe("calendar helpers", () => {
    it("reads ISO weekdays with Monday as 1 and Sunday as 7", () => {
        expect(isoWeekday("2026-12-04")).toBe(5) // Friday
        expect(isoWeekday("2026-12-06")).toBe(7) // Sunday
    })

    it("numbers ISO weeks across year boundaries", () => {
        expect(isoWeekOf("2026-01-01")).toBe(1) // Thursday: week 1 starts on Mon 29 Dec 2025
        expect(isoWeekOf("2025-12-29")).toBe(1)
        expect(isoWeekOf("2026-12-28")).toBe(53) // 2026 has 53 ISO weeks
        expect(isoWeekOf("2027-01-04")).toBe(1)
    })

    it("turns a calendar day and HH:mm in IST into the right instant", () => {
        expect(dueInstant("2026-12-04", "18:00", IST).toISOString()).toBe("2026-12-04T12:30:00.000Z")
        expect(timeOfDayAt(new Date("2026-12-04T12:30:00.000Z"), IST)).toBe("18:00")
    })
})

describe("WEEKLY", () => {
    it("repeats on the chosen weekdays across the range", () => {
        const rule = parse({ pattern: "WEEKLY", startDate: "2026-12-01", endDate: "2026-12-14", weekdays: [1, 3] })
        expect(occurrenceDates(rule)).toEqual(["2026-12-02", "2026-12-07", "2026-12-09", "2026-12-14"])
    })

    it("keeps only the chosen ISO weeks when weeks are given", () => {
        // Week 49 of 2026 starts Mon 30 Nov; week 50 starts Mon 7 Dec.
        const rule = parse({ pattern: "WEEKLY", startDate: "2026-11-30", endDate: "2026-12-13", weekdays: [1], weeks: [50] })
        expect(occurrenceDates(rule)).toEqual(["2026-12-07"])
    })

    it("treats an omitted weeks list as every week of the year", () => {
        const everyWeek = parse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-12-31", weekdays: [1] })
        const allWeeks = parse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-12-31", weekdays: [1], weeks: Array.from({ length: 53 }, (_, i) => i + 1) })
        expect(occurrenceDates(everyWeek)).toHaveLength(52)
        expect(occurrenceDates(allWeeks)).toEqual(occurrenceDates(everyWeek))
    })

    it("narrows to the chosen months", () => {
        const rule = parse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-03-31", weekdays: [7], months: [2] })
        expect(occurrenceDates(rule)).toEqual(["2026-02-01", "2026-02-08", "2026-02-15", "2026-02-22"])
    })
})

describe("MONTHLY_DAYS", () => {
    it("repeats on the chosen days of each month", () => {
        const rule = parse({ pattern: "MONTHLY_DAYS", startDate: "2027-01-01", endDate: "2027-03-31", monthDays: [1, 15] })
        expect(occurrenceDates(rule)).toEqual(["2027-01-01", "2027-01-15", "2027-02-01", "2027-02-15", "2027-03-01", "2027-03-15"])
    })

    it("takes the real last day of each month, leap years included", () => {
        const rule = parse({ pattern: "MONTHLY_DAYS", startDate: "2028-01-01", endDate: "2028-03-31", monthDays: [], lastDay: true })
        expect(occurrenceDates(rule)).toEqual(["2028-01-31", "2028-02-29", "2028-03-31"])
    })

    it("skips months that have no such day rather than moving the date", () => {
        const rule = parse({ pattern: "MONTHLY_DAYS", startDate: "2027-02-01", endDate: "2027-06-30", monthDays: [31] })
        expect(occurrenceDates(rule)).toEqual(["2027-03-31", "2027-05-31"])
    })

    it("combines chosen days with the last day", () => {
        const rule = parse({ pattern: "MONTHLY_DAYS", startDate: "2027-02-01", endDate: "2027-03-31", monthDays: [5], lastDay: true })
        expect(occurrenceDates(rule)).toEqual(["2027-02-05", "2027-02-28", "2027-03-05", "2027-03-31"])
    })

    it("honours the months filter for 'all months' versus picked months", () => {
        const rule = parse({ pattern: "MONTHLY_DAYS", startDate: "2027-01-01", endDate: "2027-12-31", monthDays: [10], months: [4, 10] })
        expect(occurrenceDates(rule)).toEqual(["2027-04-10", "2027-10-10"])
    })
})

describe("MONTHLY_WEEKDAY", () => {
    it("finds the nth weekday of each month", () => {
        // Dec 2026: Tuesdays fall on 1, 8, 15, 22, 29.
        const rule = parse({ pattern: "MONTHLY_WEEKDAY", startDate: "2026-12-01", endDate: "2026-12-31", ordinal: 2, weekday: 2 })
        expect(occurrenceDates(rule)).toEqual(["2026-12-08"])
    })

    it("finds the last weekday of each month", () => {
        // Dec 2026: the last Friday is the 25th (the 31st is a Thursday).
        const rule = parse({ pattern: "MONTHLY_WEEKDAY", startDate: "2026-12-01", endDate: "2026-12-31", ordinal: -1, weekday: 5 })
        expect(occurrenceDates(rule)).toEqual(["2026-12-25"])
    })

    it("finds the last Monday of a month that has only four", () => {
        // Feb 2027 has four Mondays (1, 8, 15, 22); the 'last Monday' is the 22nd.
        const rule = parse({ pattern: "MONTHLY_WEEKDAY", startDate: "2027-02-01", endDate: "2027-02-28", ordinal: -1, weekday: 1 })
        expect(occurrenceDates(rule)).toEqual(["2027-02-22"])
    })
})

describe("SPECIFIC_DATES", () => {
    it("returns the chosen dates once each, in order", () => {
        const rule = parse({ pattern: "SPECIFIC_DATES", dates: ["2026-12-20", "2026-12-05"] })
        expect(occurrenceDates(rule)).toEqual(["2026-12-05", "2026-12-20"])
    })
})

describe("validation", () => {
    const base = { startDate: "2026-12-01", endDate: "2026-12-31" }

    it("rejects impossible calendar dates", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "SPECIFIC_DATES", dates: ["2026-02-30"] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, startDate: "2026-13-01", weekdays: [1] }).success).toBe(false)
    })

    it("rejects an end before the start", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, startDate: "2026-12-10", endDate: "2026-12-01", weekdays: [1] }).success).toBe(false)
    })

    it("rejects a span longer than a year", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2027-01-02", weekdays: [1] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-12-31", weekdays: [1] }).success).toBe(true)
    })

    it("needs at least one weekday, one day of the month, or a last-day pick", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, weekdays: [] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "MONTHLY_DAYS", ...base, monthDays: [], lastDay: false }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "MONTHLY_DAYS", ...base, monthDays: [], lastDay: true }).success).toBe(true)
    })

    it("rejects out-of-range weeks, months and weekdays", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, weekdays: [1], weeks: [0] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, weekdays: [1], weeks: [54] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, weekdays: [1], months: [13] }).success).toBe(false)
        expect(recurrenceRuleSchema.safeParse({ pattern: "WEEKLY", ...base, weekdays: [8] }).success).toBe(false)
    })

    it("rejects too many specific dates and duplicates", () => {
        expect(recurrenceRuleSchema.safeParse({ pattern: "SPECIFIC_DATES", dates: ["2026-12-01", "2026-12-01"] }).success).toBe(false)
    })
})

describe("plannedOccurrences", () => {
    it("drops occurrences whose due moment has already passed", () => {
        // 13:00 UTC on 4 Dec is 18:30 IST: the 18:00 due on 4 Dec has gone, the 7 Dec one has not.
        const rule = parse({ pattern: "WEEKLY", startDate: "2026-12-04", endDate: "2026-12-07", weekdays: [5, 1] })
        const planned = plannedOccurrences(rule, { dueTime: "18:00", now: new Date("2026-12-04T13:00:00.000Z"), offsetMinutes: IST })
        expect(planned.map((p) => p.date)).toEqual(["2026-12-07"])
    })

    it("limits to occurrences due by the horizon", () => {
        const rule = parse({ pattern: "WEEKLY", startDate: "2026-12-01", endDate: "2026-12-31", weekdays: [1] })
        const planned = plannedOccurrences(rule, {
            dueTime: "18:00",
            now: new Date("2026-11-30T00:00:00.000Z"),
            offsetMinutes: IST,
            until: dueInstant("2026-12-10", "23:59", IST),
        })
        expect(planned.map((p) => p.date)).toEqual(["2026-12-07"])
    })
})

describe("describeRecurrence", () => {
    it("summarises weekly picks with compressed week ranges", () => {
        expect(describeRecurrence(parse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-12-31", weekdays: [3, 1] }))).toBe("Every Mon, Wed")
        expect(
            describeRecurrence(parse({ pattern: "WEEKLY", startDate: "2026-01-01", endDate: "2026-12-31", weekdays: [1], weeks: [1, 2, 3, 10, 11, 12, 20] })),
        ).toBe("Every Mon · weeks 1–3, 10–12, 20")
    })

    it("summarises monthly picks", () => {
        expect(describeRecurrence(parse({ pattern: "MONTHLY_DAYS", startDate: "2026-01-01", endDate: "2026-12-31", monthDays: [1, 15, 31], lastDay: true }))).toBe(
            "Monthly on the 1st, 15th, 31st, last day",
        )
        expect(describeRecurrence(parse({ pattern: "MONTHLY_WEEKDAY", startDate: "2026-01-01", endDate: "2026-12-31", ordinal: 2, weekday: 2, months: [1, 6] }))).toBe(
            "Monthly on the 2nd Tue · Jan, Jun",
        )
    })
})
