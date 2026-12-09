"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.clearExpiredAuthRows = clearExpiredAuthRows;
exports.clearExpired = clearExpired;
exports.scheduleClearExpiredJob = scheduleClearExpiredJob;
const logging_1 = __importDefault(require("@tryghost/logging"));
const affected_rows_1 = require("../../lib/db-types/affected-rows");
const default_index_name_1 = require("../../data/schema/lib/default-index-name");
const clear_expired_auth_rows_job_1 = __importDefault(require("./clear-expired-auth-rows-job"));
// Better Auth reads expiry on use but never purges these rows (plan §4.6)
const TABLES = ['user_sessions', 'verifications'];
const BATCH_SIZE = 500;
/**
 * Deletes expired rows in batches. Reads the ids first, then deletes by
 * primary key, so it locks rows in the same order as Better Auth's writes; a
 * DELETE ranging over the expiry index can deadlock with them.
 */
async function clearExpiredAuthRows(knex, { batchSize = BATCH_SIZE } = {}) {
    const deleted = { user_sessions: 0, verifications: 0 };
    for (const table of TABLES) {
        for (;;) {
            const now = new Date();
            const ids = await knex(table)
                .where('expires_at', '<', now)
                .limit(batchSize)
                .pluck('id');
            if (ids.length === 0) {
                break;
            }
            // MySQL may still pick the expiry index for a short id list. SQLite (dev and testing only) reads the hint as a comment
            const result = await knex.raw(`DELETE /*+ NO_INDEX(${table} ${(0, default_index_name_1.defaultIndexName)(table, 'expires_at')}) */ FROM ?? WHERE ?? IN (${ids.map(() => '?').join(', ')}) AND ?? < ?`, [table, 'id', ...ids, 'expires_at', now]);
            deleted[table] += (0, affected_rows_1.getAffectedRows)(result);
            if (ids.length < batchSize) {
                break;
            }
        }
    }
    return deleted;
}
/** The job handler */
async function clearExpired() {
    const { knex } = require('../../data/db');
    const deleted = await clearExpiredAuthRows(knex);
    logging_1.default.info({ system: { event: 'clear_expired_auth_rows.completed', deleted } }, `[Background Job] clear-expired-auth-rows removed ${deleted.user_sessions} sessions and ${deleted.verifications} verifications`);
}
let scheduled = false;
/** Schedules the daily cleanup under either engine, since sessions outlive a rollback */
async function scheduleClearExpiredJob(jobsService) {
    if (scheduled) {
        return;
    }
    // Random off-peak time (00:00-05:59) so a fleet of sites doesn't run at once
    const cron = `${Math.floor(Math.random() * 60)} ${Math.floor(Math.random() * 60)} ${Math.floor(Math.random() * 6)} * * *`;
    logging_1.default.info(`[Background Job] clear-expired-auth-rows scheduled at ${cron}`);
    await jobsService.scheduleRecurring(new clear_expired_auth_rows_job_1.default(), { cron });
    scheduled = true;
}
