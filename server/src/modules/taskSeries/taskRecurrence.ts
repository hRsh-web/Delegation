import { z } from "zod"
import { AppError } from "../../utils/AppError.js"

/**
 * Calendar rules for repeating a delegation. Everything here is pure: no database, no clock except the `now`
 * passed in. Dates are calendar days written YYYY-MM-DD; a delegation's due moment is that day at a fixed local
 * time (the organisation's offset, IST by default).
 *
 * Patterns:
 *  - WEEKLY: on the chosen weekdays (1 = Mon … 7 = Sun).
 *  - MONTHLY_DAYS: on the chosen days of the month, and/or the last day of the month.
 *  - MONTHLY_WEEKDAY: on the nth weekday of the month (ordinal 1–4, or -1 for the last one), e.g. "2nd Tuesday".
 *  - SPECIFIC_DATES: exactly the dates listed.
 *
 * `weeks` (ISO week numbers 1–53) and `months` (1–12) narrow the calendar patterns. Leaving them out means every
 * week and every month, so "all weeks of the year" and "all months of the year" are simply the default.
 */

export const MAX_SERIES_OCCURRENCES = 400
export const MAX_SERIES_SPAN_DAYS = 366
export const MAX_SPECIFIC_DATES = 120
/** How far ahead occurrences are created. Monthly patterns need more than a few weeks of runway. */
export const SERIES_HORIZON_DAYS = 35

const MS_PER_DAY = 86_400_000
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/
const WEEKDAY_NAMES = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const ORDINAL_NAMES: Record<number, string> = { 1: "1st", 2: "2nd", 3: "3rd", 4: "4th", [-1]: "last" }

const isUnique = <T>(values: readonly T[]): boolean => new Set(values).size === values.length

const dateKey = z
    .string()
    .regex(DATE_KEY, "Use a date like 2026-03-14.")
    .refine((value) => parseDateKey(value) !== null, "That is not a real calendar date.")

const weekList = z.array(z.number().int().min(1).max(53)).min(1).max(53).refine(isUnique, "Each week can be picked once.")
const monthList = z.array(z.number().int().min(1).max(12)).min(1).max(12).refine(isUnique, "Each month can be picked once.")

const calendarRange = {
    startDate: dateKey,
    endDate: dateKey,
    weeks: weekList.optional(),
    months: monthList.optional(),
}

export const recurrenceRuleSchema = z
    .discriminatedUnion("pattern", [
        z.object({
            pattern: z.literal("WEEKLY"),
            ...calendarRange,
            weekdays: z.array(z.number().int().min(1).max(7)).min(1).max(7).refine(isUnique, "Each weekday can be picked once."),
        }),
        z.object({
            pattern: z.literal("MONTHLY_DAYS"),
            ...calendarRange,
            monthDays: z.array(z.number().int().min(1).max(31)).max(31).refine(isUnique, "Each day can be picked once.").default([]),
            lastDay: z.boolean().default(false),
        }),
        z.object({
            pattern: z.literal("MONTHLY_WEEKDAY"),
            ...calendarRange,
            ordinal: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(-1)]),
            weekday: z.number().int().min(1).max(7),
        }),
        z.object({
            pattern: z.literal("SPECIFIC_DATES"),
            dates: z.array(dateKey).min(1).max(MAX_SPECIFIC_DATES).refine(isUnique, "Each date can be picked once."),
        }),
    ])
    .superRefine((rule, ctx) => {
        if (rule.pattern === "SPECIFIC_DATES") return
        if (rule.startDate > rule.endDate) {
            ctx.addIssue({ code: "custom", path: ["endDate"], message: "The end date is before the start date." })
            return
        }
        if (daysBetween(rule.startDate, rule.endDate) > MAX_SERIES_SPAN_DAYS - 1) {
            ctx.addIssue({ code: "custom", path: ["endDate"], message: `A repeat can run for at most ${MAX_SERIES_SPAN_DAYS} days.` })
        }
        if (rule.pattern === "MONTHLY_DAYS" && rule.monthDays.length === 0 && !rule.lastDay) {
            ctx.addIssue({ code: "custom", path: ["monthDays"], message: "Pick a day of the month or the last day." })
        }
    })

export type RecurrenceRule = z.infer<typeof recurrenceRuleSchema>

type DateParts = { year: number; month: number; day: number }

const parseDateKey = (key: string): DateParts | null => {
    if (!DATE_KEY.test(key)) return null
    const year = Number(key.slice(0, 4))
    const month = Number(key.slice(5, 7))
    const day = Number(key.slice(8, 10))
    const probe = new Date(Date.UTC(year, month - 1, day))
    if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null
    return { year, month, day }
}

/** Whole calendar days from `from` to `to` (both YYYY-MM-DD). */
const dayIndex = (key: string): number => {
    const parts = parseDateKey(key)
    if (!parts) throw new AppError(`Invalid date ${key}`, 400)
    return Date.UTC(parts.year, parts.month - 1, parts.day) / MS_PER_DAY
}

const daysBetween = (from: string, to: string): number => dayIndex(to) - dayIndex(from)

const keyFromIndex = (index: number): string => new Date(index * MS_PER_DAY).toISOString().slice(0, 10)

const daysInMonth = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate()

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export const isoWeekday = (key: string): number => {
    const day = new Date(dayIndex(key) * MS_PER_DAY).getUTCDay()
    return day === 0 ? 7 : day
}

/** ISO-8601 week number (1–53). Week 1 is the week holding the year's first Thursday. */
export const isoWeekOf = (key: string): number => {
    const date = new Date(dayIndex(key) * MS_PER_DAY)
    const weekday = (date.getUTCDay() + 6) % 7
    date.setUTCDate(date.getUTCDate() - weekday + 3)
    const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4))
    firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3)
    return 1 + Math.round((date.getTime() - firstThursday.getTime()) / MS_PER_DAY / 7)
}

/** Calendar date (YYYY-MM-DD) of an instant, read in the organisation's offset. */
export const dateKeyAt = (instant: Date, offsetMinutes: number): string =>
    new Date(instant.getTime() + offsetMinutes * 60_000).toISOString().slice(0, 10)

/** Local HH:mm of an instant, read in the organisation's offset. */
export const timeOfDayAt = (instant: Date, offsetMinutes: number): string => {
    const local = new Date(instant.getTime() + offsetMinutes * 60_000)
    return `${String(local.getUTCHours()).padStart(2, "0")}:${String(local.getUTCMinutes()).padStart(2, "0")}`
}

/** The instant at which `dateKey` at `time` (HH:mm) happens in the organisation's offset. */
export const dueInstant = (dateKey: string, time: string, offsetMinutes: number): Date => {
    const parts = parseDateKey(dateKey)
    const [hours, minutes] = time.split(":").map(Number)
    if (!parts || !Number.isFinite(hours) || !Number.isFinite(minutes)) throw new AppError(`Invalid due time ${dateKey} ${time}`, 400)
    return new Date(Date.UTC(parts.year, parts.month - 1, parts.day, hours!, minutes!) - offsetMinutes * 60_000)
}

const matchesCalendar = (rule: Exclude<RecurrenceRule, { pattern: "SPECIFIC_DATES" }>, key: string): boolean => {
    if (rule.weeks && !rule.weeks.includes(isoWeekOf(key))) return false
    const month = Number(key.slice(5, 7))
    if (rule.months && !rule.months.includes(month)) return false
    switch (rule.pattern) {
        case "WEEKLY":
            return rule.weekdays.includes(isoWeekday(key))
        case "MONTHLY_DAYS": {
            const year = Number(key.slice(0, 4))
            const day = Number(key.slice(8, 10))
            return rule.monthDays.includes(day) || (rule.lastDay && day === daysInMonth(year, month))
        }
        case "MONTHLY_WEEKDAY": {
            if (isoWeekday(key) !== rule.weekday) return false
            const day = Number(key.slice(8, 10))
            if (rule.ordinal === -1) return day + 7 > daysInMonth(Number(key.slice(0, 4)), month)
            return Math.ceil(day / 7) === rule.ordinal
        }
    }
}

/**
 * Every calendar date the rule covers, ascending and unique. Throws when the rule would create more than
 * MAX_SERIES_OCCURRENCES delegations, so an oversized pick is refused rather than silently truncated.
 */
export const occurrenceDates = (rule: RecurrenceRule): string[] => {
    let dates: string[]
    if (rule.pattern === "SPECIFIC_DATES") {
        dates = [...new Set(rule.dates)].sort()
    } else {
        dates = []
        const first = dayIndex(rule.startDate)
        const last = dayIndex(rule.endDate)
        for (let index = first; index <= last; index++) {
            const key = keyFromIndex(index)
            if (matchesCalendar(rule, key)) dates.push(key)
        }
    }
    if (dates.length > MAX_SERIES_OCCURRENCES) {
        throw new AppError(`This repeat would create ${dates.length} delegations. The most one repeat can make is ${MAX_SERIES_OCCURRENCES}. Shorten the dates or pick fewer days.`, 422)
    }
    return dates
}

export type PlannedOccurrence = { date: string; due: Date }

/**
 * The occurrences that are still to come: each date paired with its due moment, dropping any whose due moment has
 * already passed. Used both when the repeat is created and by the generator that keeps the horizon filled.
 */
export const plannedOccurrences = (
    rule: RecurrenceRule,
    options: { dueTime: string; now: Date; offsetMinutes: number; until?: Date },
): PlannedOccurrence[] => {
    const { dueTime, now, offsetMinutes, until } = options
    return occurrenceDates(rule)
        .map((date) => ({ date, due: dueInstant(date, dueTime, offsetMinutes) }))
        .filter((occurrence) => occurrence.due.getTime() > now.getTime() && (!until || occurrence.due.getTime() <= until.getTime()))
}

/** [1, 2, 3, 5, 9, 10] → "1–3, 5, 9–10". */
const compressRanges = (values: readonly number[]): string => {
    const ranges: Array<[number, number]> = []
    for (const value of [...values].sort((a, b) => a - b)) {
        const last = ranges[ranges.length - 1]
        if (last && value === last[1] + 1) last[1] = value
        else ranges.push([value, value])
    }
    return ranges.map(([start, end]) => (start === end ? `${start}` : `${start}–${end}`)).join(", ")
}

const scopeSuffix = (rule: Exclude<RecurrenceRule, { pattern: "SPECIFIC_DATES" }>): string => {
    const parts: string[] = []
    if (rule.weeks) parts.push(`weeks ${compressRanges(rule.weeks)}`)
    if (rule.months) parts.push(rule.months.map((m) => MONTH_NAMES[m]).join(", "))
    return parts.length ? ` · ${parts.join(" · ")}` : ""
}

/** Short, plain description for lists and the form, e.g. "Every Mon, Wed · weeks 1–12". */
export const describeRecurrence = (rule: RecurrenceRule): string => {
    switch (rule.pattern) {
        case "SPECIFIC_DATES":
            return `On ${rule.dates.length} chosen ${rule.dates.length === 1 ? "date" : "dates"}`
        case "WEEKLY": {
            const days = [...rule.weekdays].sort((a, b) => a - b).map((d) => WEEKDAY_NAMES[d]).join(", ")
            return `Every ${days}${scopeSuffix(rule)}`
        }
        case "MONTHLY_DAYS": {
            const days = [...rule.monthDays].sort((a, b) => a - b).map(ordinalDay)
            if (rule.lastDay) days.push("last day")
            return `Monthly on the ${days.join(", ")}${scopeSuffix(rule)}`
        }
        case "MONTHLY_WEEKDAY":
            return `Monthly on the ${ORDINAL_NAMES[rule.ordinal]} ${WEEKDAY_NAMES[rule.weekday]}${scopeSuffix(rule)}`
    }
}

const ordinalDay = (day: number): string => {
    const suffix = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th"
    return `${day}${suffix}`
}

/** `HH:mm` (24h) must be a real time. */
export const isDueTime = (value: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
