"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.schedulePendingCheckoutsCleanupJob = schedulePendingCheckoutsCleanupJob;
const logging_1 = __importDefault(require("@tryghost/logging"));
const clean_pending_checkouts_job_1 = __importDefault(require("./clean-pending-checkouts-job"));
let scheduled = false;
/** At a random time before 06:00, so sites don't all clean up at once. */
async function schedulePendingCheckoutsCleanupJob(jobsService) {
    if (scheduled) {
        return;
    }
    const cron = `${Math.floor(Math.random() * 60)} ${Math.floor(Math.random() * 60)} ${Math.floor(Math.random() * 6)} * * *`;
    logging_1.default.info(`[Background Job] clean-pending-checkouts scheduled at ${cron}`);
    await jobsService.scheduleRecurring(new clean_pending_checkouts_job_1.default(), { cron });
    scheduled = true;
}
