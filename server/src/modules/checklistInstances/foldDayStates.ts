export type RunState = "done" | "late" | "missed" | "open"
export type FoldedDayState = RunState | "partial"

// One day of a checklist that several people (or stores) fill, folded into a single cell.
// - Everyone finished: "late" if anyone was late, otherwise "done".
// - Nobody finished: "missed" if any run's time is up, otherwise still "open".
// - Some finished and some not: "partial", so a person's miss is never hidden by the others.
export const foldDayStates = (states: readonly RunState[]): FoldedDayState => {
    if (states.length === 0) return "open"
    const finished = states.filter((s) => s === "done" || s === "late").length
    if (finished === states.length) return states.includes("late") ? "late" : "done"
    if (finished === 0) return states.includes("missed") ? "missed" : "open"
    return "partial"
}
