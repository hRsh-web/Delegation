// How one question in a bulk-created checklist is answered. Shared by the sheet template and the
// import so the two can never disagree about what a row means.
export const ANSWER_MODES = ["PHOTO_ONLY", "YES_PHOTO_NO_REMARKS"] as const
export type AnswerMode = (typeof ANSWER_MODES)[number]

// The text a person sees in the sheet's dropdown and in the review step.
export const ANSWER_MODE_TEXT: Record<AnswerMode, string> = {
    PHOTO_ONLY: "Photo only",
    YES_PHOTO_NO_REMARKS: "Yes with photo, No with remarks",
}

// Sheets from before this column existed said Yes under "Photos Required" for a photo-only question.
const PHOTO_ONLY_WORDS = new Set(["photo only", "photos only", "photo", "yes", "y", "true", "1"])

// Anything that is not a photo-only word is the default: a Yes/No question.
export const parseAnswerMode = (text: string): AnswerMode =>
    PHOTO_ONLY_WORDS.has(text.trim().toLowerCase()) ? "PHOTO_ONLY" : "YES_PHOTO_NO_REMARKS"

// Photo-only is a single photo input. Yes/No asks for a photo on Yes and a remark on No.
export const answerItemFields = (answer: AnswerMode) =>
    answer === "PHOTO_ONLY"
        ? { itemType: "STANDARD" as const, requiredImageCount: 1, yesActions: undefined, noActions: undefined }
        : { itemType: "YES_NO" as const, requiredImageCount: 0, yesActions: ["REQUIRE_PHOTO" as const], noActions: ["ASK_REASON" as const] }
