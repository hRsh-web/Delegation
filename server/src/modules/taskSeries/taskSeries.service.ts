import { createId } from "@paralleldrive/cuid2"
import { and, eq, gte, inArray, isNull, lt } from "drizzle-orm"
import { db } from "../../config/db.js"
import { env } from "../../config/env.js"
import { taskSeries, taskSeriesOccurrences, users, type TaskSeriesTemplate } from "../../db/schema/index.js"
import type { AccessTokenPayload } from "../../middleware/auth/auth.js"
import { AppError } from "../../utils/AppError.js"
import { isDuplicateEntryError } from "../../utils/dbErrors.js"
import { isAdminOrPc } from "../../utils/roles.js"
import { auditService } from "../audit/audit.service.js"
import { taskService } from "../tasks/task.service.js"
import type { CreateTaskInput } from "../tasks/task.validation.js"
import {
    SERIES_HORIZON_DAYS,
    dateKeyAt,
    describeRecurrence,
    plannedOccurrences,
    timeOfDayAt,
    type PlannedOccurrence,
    type RecurrenceRule,
} from "./taskRecurrence.js"

const DAY_MS = 24 * 60 * 60 * 1000
/** A claim older than this with no task behind it was interrupted (process died mid-create). */
const STALE_CLAIM_MS = 15 * 60 * 1000
/** Used when the form gives a bare date with no time: the end of that day, as the delegation form does. */
const DEFAULT_DUE_TIME = "23:59"
/** Preview shows this many dates; the total is still reported. */
const PREVIEW_LIMIT = 60

type SeriesRow = typeof taskSeries.$inferSelect
type OccurrenceOutcome =
    | { status: "created"; date: string; task: Awaited<ReturnType<typeof taskService.create>> }
    | { status: "skipped"; date: string }
    | { status: "failed"; date: string; error: string }

const endsOnOf = (rule: RecurrenceRule): string => (rule.pattern === "SPECIFIC_DATES" ? [...rule.dates].sort().at(-1)! : rule.endDate)

const horizonEnd = (now: Date): Date => new Date(now.getTime() + SERIES_HORIZON_DAYS * DAY_MS)

const templateOf = (fields: Omit<CreateTaskInput, "dueDate" | "startDate">): TaskSeriesTemplate => ({
    title: fields.title,
    description: fields.description ?? null,
    priority: fields.priority ?? "medium",
    reminderMinutesBefore: fields.reminderMinutesBefore ?? null,
    reminderChannel: fields.reminderChannel ?? "notification",
    assigneeId: fields.assigneeId ?? null,
    additionalAssigneeIds: fields.additionalAssigneeIds ?? [],
    departmentId: fields.departmentId ?? null,
    tagIds: fields.tagIds ?? [],
    reviewerIds: fields.reviewerIds ?? [],
    status: fields.status === "draft" ? "draft" : "todo",
});

const createInputFor = (template: TaskSeriesTemplate, occurrence: PlannedOccurrence): CreateTaskInput => ({
    title: template.title,
    description: template.description ?? undefined,
    status: template.status,
    priority: template.priority,
    reminderMinutesBefore: template.reminderMinutesBefore ?? undefined,
    reminderChannel: template.reminderChannel,
    assigneeId: template.assigneeId ?? undefined,
    additionalAssigneeIds: template.additionalAssigneeIds.length ? template.additionalAssigneeIds : undefined,
    departmentId: template.departmentId ?? undefined,
    tagIds: template.tagIds.length ? template.tagIds : undefined,
    reviewerIds: template.reviewerIds.length ? template.reviewerIds : undefined,
    dueDate: occurrence.due.toISOString(),
});

/** Who the generator acts as: the person who set the repeat up, read fresh so their current role applies. */
const actorFor = async (userId: string): Promise<AccessTokenPayload | null> => {
    const [row] = await db
        .select({ id: users.id, role: users.role, departmentId: users.departmentId, storeId: users.storeId })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
    if (!row) return null;
    return { sub: row.id, role: row.role, departmentId: row.departmentId ?? undefined, storeId: row.storeId ?? undefined };
};

const offsetMinutes = () => env.CHECKLIST_TIMEZONE_OFFSET_MINUTES;

/**
 * Claims one occurrence date and creates its delegation through the normal create path, so approvals, notifications
 * and audit all apply exactly as for a hand-made delegation. The unique (seriesId, occurrenceDate) key decides who
 * creates it when the request and the generator race.
 */
const createOccurrence = async (series: SeriesRow, occurrence: PlannedOccurrence, actor: AccessTokenPayload): Promise<OccurrenceOutcome> => {
    const claimId = createId();
    try {
        await db.insert(taskSeriesOccurrences).values({
            id: claimId,
            seriesId: series.id,
            occurrenceDate: occurrence.date,
            dueDate: occurrence.due,
            status: "claimed",
        });
    } catch (error) {
        if (isDuplicateEntryError(error)) return { status: "skipped", date: occurrence.date };
        throw error;
    }

    try {
        const task = await taskService.create(createInputFor(series.template, occurrence), actor, { seriesId: series.id });
        await db
            .update(taskSeriesOccurrences)
            .set({ status: "created", taskId: task.id, updatedAt: new Date() })
            .where(eq(taskSeriesOccurrences.id, claimId));
        return { status: "created", date: occurrence.date, task };
    } catch (error) {
        const message = error instanceof Error ? error.message : "The delegation could not be created.";
        await db
            .update(taskSeriesOccurrences)
            .set({ status: "failed", error: message.slice(0, 500), updatedAt: new Date() })
            .where(eq(taskSeriesOccurrences.id, claimId));
        return { status: "failed", date: occurrence.date, error: message };
    }
};

export const taskSeriesService = {
    /** The dates a repeat would create, with no side effects. Feeds the live preview in the form. */
    preview(recurrence: RecurrenceRule, dueDate: string | undefined, now: Date = new Date()) {
        const dueTime = dueDate ? timeOfDayAt(new Date(dueDate), offsetMinutes()) : DEFAULT_DUE_TIME;
        const planned = plannedOccurrences(recurrence, { dueTime, now, offsetMinutes: offsetMinutes() });
        return {
            summary: describeRecurrence(recurrence),
            dueTime,
            total: planned.length,
            truncated: planned.length > PREVIEW_LIMIT,
            occurrences: planned.slice(0, PREVIEW_LIMIT).map((occurrence) => ({ date: occurrence.date, due: occurrence.due.toISOString() })),
        };
    },

    /**
     * Stores the repeat and creates the delegations that fall inside the horizon now. Later ones are created by the
     * hourly generator as their horizon arrives. The first upcoming delegation is always created now, even when it
     * lies beyond the horizon, so the caller gets a task back.
     */
    async create(input: CreateTaskInput & { recurrence: RecurrenceRule }, user: AccessTokenPayload) {
        const { recurrence, dueDate, startDate: _startDate, ...fields } = input;
        const now = new Date();
        const dueTime = dueDate ? timeOfDayAt(new Date(dueDate), offsetMinutes()) : DEFAULT_DUE_TIME;
        const planned = plannedOccurrences(recurrence, { dueTime, now, offsetMinutes: offsetMinutes() });
        if (planned.length === 0) {
            throw AppError.unprocessable("None of the dates in this repeat are still to come. Pick a later date.");
        }

        const seriesId = createId();
        const summary = describeRecurrence(recurrence);
        const endsOn = endsOnOf(recurrence);
        const series: SeriesRow = {
            id: seriesId,
            createdById: user.sub,
            rule: recurrence,
            summary,
            dueTime,
            endsOn,
            template: templateOf(fields),
            cancelledAt: null,
            cancelledById: null,
            createdAt: now,
            updatedAt: now,
        };
        await db.insert(taskSeries).values(series);

        const horizon = horizonEnd(now);
        const immediate = planned.filter((occurrence, index) => index === 0 || occurrence.due <= horizon);
        const outcomes: OccurrenceOutcome[] = [];
        for (const occurrence of immediate) {
            outcomes.push(await createOccurrence(series, occurrence, user));
        }

        const created = outcomes.filter((o): o is Extract<OccurrenceOutcome, { status: "created" }> => o.status === "created");
        if (created.length === 0) {
            // Nothing could be created, so the repeat is not kept: the form can be fixed and submitted again.
            await db.delete(taskSeries).where(eq(taskSeries.id, seriesId));
            const failure = outcomes.find((o): o is Extract<OccurrenceOutcome, { status: "failed" }> => o.status === "failed");
            throw AppError.badRequest(failure?.error ?? "The delegation could not be created.");
        }

        await auditService.record({
            entityType: "TaskSeries",
            entityId: seriesId,
            action: "CREATE",
            actorId: user.sub,
            after: { summary, plannedCount: planned.length, createdNow: created.length, endsOn },
        });

        const first = created[0]!.task;
        return {
            ...first,
            series: {
                id: seriesId,
                summary,
                dueTime,
                plannedCount: planned.length,
                createdCount: created.length,
                endsOn,
            },
        };
    },

    /**
     * Creates any occurrence that is now inside the horizon and not yet claimed. Runs hourly; safe to run any number
     * of times because every occurrence is claimed before it is created.
     */
    async generateDue(now: Date = new Date()): Promise<{ seriesChecked: number; created: number; failed: number }> {
        const today = dateKeyAt(now, offsetMinutes());
        const active = await db
            .select()
            .from(taskSeries)
            .where(and(isNull(taskSeries.cancelledAt), gte(taskSeries.endsOn, today)));

        let created = 0;
        let failed = 0;
        for (const series of active) {
            try {
                const result = await generateForSeries(series, now);
                created += result.created;
                failed += result.failed;
            } catch (error) {
                failed += 1;
                console.error(`[task-series] generation failed for ${series.id}:`, error);
            }
        }
        return { seriesChecked: active.length, created, failed };
    },

    /** Stops a repeat from making more delegations. Delegations already made stay as they are. */
    async cancel(seriesId: string, user: AccessTokenPayload) {
        const [series] = await db.select().from(taskSeries).where(eq(taskSeries.id, seriesId)).limit(1);
        if (!series) throw AppError.notFound("Repeat not found");
        if (series.createdById !== user.sub && !isAdminOrPc(user.role)) {
            throw AppError.forbidden("Only the person who set this repeat up, or an admin, can stop it.");
        }
        if (series.cancelledAt) return series;

        const now = new Date();
        await db
            .update(taskSeries)
            .set({ cancelledAt: now, cancelledById: user.sub, updatedAt: now })
            .where(eq(taskSeries.id, seriesId));
        await auditService.record({ entityType: "TaskSeries", entityId: seriesId, action: "CANCEL", actorId: user.sub, before: series });
        return { ...series, cancelledAt: now, cancelledById: user.sub };
    },
};

const generateForSeries = async (series: SeriesRow, now: Date) => {
    // A claim left behind by an interrupted create would block its date forever, so it is closed off here.
    await db
        .update(taskSeriesOccurrences)
        .set({ status: "failed", error: "Interrupted before the delegation was created.", updatedAt: now })
        .where(and(
            eq(taskSeriesOccurrences.seriesId, series.id),
            eq(taskSeriesOccurrences.status, "claimed"),
            lt(taskSeriesOccurrences.createdAt, new Date(now.getTime() - STALE_CLAIM_MS)),
        ));

    const planned = plannedOccurrences(series.rule, {
        dueTime: series.dueTime,
        now,
        offsetMinutes: offsetMinutes(),
        until: horizonEnd(now),
    });
    if (planned.length === 0) return { created: 0, failed: 0 };

    const claimed = await db
        .select({ date: taskSeriesOccurrences.occurrenceDate })
        .from(taskSeriesOccurrences)
        .where(and(eq(taskSeriesOccurrences.seriesId, series.id), inArray(taskSeriesOccurrences.occurrenceDate, planned.map((o) => o.date))));
    const taken = new Set(claimed.map((row) => row.date));
    const fresh = planned.filter((occurrence) => !taken.has(occurrence.date));
    if (fresh.length === 0) return { created: 0, failed: 0 };

    const actor = await actorFor(series.createdById);
    if (!actor) throw new Error(`creator ${series.createdById} no longer exists`);

    let created = 0;
    let failed = 0;
    for (const occurrence of fresh) {
        const outcome = await createOccurrence(series, occurrence, actor);
        if (outcome.status === "created") created += 1;
        if (outcome.status === "failed") failed += 1;
    }
    return { created, failed };
};
