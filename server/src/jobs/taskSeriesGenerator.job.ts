import { scheduleJob } from "../utils/jobTracker.js"
import { taskSeriesService } from "../modules/taskSeries/taskSeries.service.js"

/** Keeps every active repeat's delegations created up to the horizon. Hourly, at a minute the other jobs avoid. */
export const startTaskSeriesGenerator = () => {
    scheduleJob("task-series-generator", "25 * * * *", 60, async () => {
        const result = await taskSeriesService.generateDue()
        if (result.created || result.failed) console.log(`[task-series] created ${result.created}, failed ${result.failed} across ${result.seriesChecked} repeats`)
    })
}
