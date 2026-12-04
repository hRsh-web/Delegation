import type { Request, Response } from "express"
import { asyncHandler } from "../../utils/asyncHandler.js"
import { routeParam } from "../../utils/routeParam.js"
import { recurrencePreviewSchema } from "../tasks/task.validation.js"
import { taskSeriesService } from "./taskSeries.service.js"

export const taskSeriesController = {
    preview : asyncHandler(async (req : Request, res : Response) => {
        const { recurrence, dueDate } = recurrencePreviewSchema.parse(req.body);
        res.json({ success : true, data : taskSeriesService.preview(recurrence, dueDate) });
    }),

    cancel : asyncHandler(async (req : Request, res : Response) => {
        const series = await taskSeriesService.cancel(routeParam(req, "id"), req.user!);
        res.json({ success : true, data : series });
    }),
};
