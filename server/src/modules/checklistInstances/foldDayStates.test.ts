import { describe, expect, it } from "vitest"
import { foldDayStates } from "./foldDayStates.js"

describe("foldDayStates", () => {
    it("is done when everyone finished on time", () => {
        expect(foldDayStates(["done", "done", "done"])).toBe("done")
    })

    it("is late when everyone finished and anyone was late", () => {
        expect(foldDayStates(["done", "late", "done"])).toBe("late")
    })

    it("is missed when nobody finished and a run's time is up", () => {
        expect(foldDayStates(["missed", "open"])).toBe("missed")
        expect(foldDayStates(["missed", "missed"])).toBe("missed")
    })

    it("is open when nobody finished and nothing is overdue yet", () => {
        expect(foldDayStates(["open", "open"])).toBe("open")
    })

    it("is partial when some finished and some did not", () => {
        expect(foldDayStates(["done", "missed"])).toBe("partial")
        expect(foldDayStates(["late", "open"])).toBe("partial")
    })

    it("treats a single run as itself", () => {
        expect(foldDayStates(["done"])).toBe("done")
        expect(foldDayStates(["missed"])).toBe("missed")
    })

    it("has nothing to fold for an empty day", () => {
        expect(foldDayStates([])).toBe("open")
    })
})
