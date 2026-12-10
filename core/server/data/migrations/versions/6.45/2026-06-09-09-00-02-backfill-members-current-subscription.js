"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const logging_1 = __importDefault(require("@tryghost/logging"));
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // On very large sites this backfill can be run manually ahead of the
    // deploy (e.g. via the Stats-Service) so the boot-blocking migration
    // doesn't have to do the expensive scan+sort. If the table is already
    // populated — by such a pre-run, or a previous run of this migration —
    // verify and no-op, so re-running is safe and cheap.
    const alreadyPopulated = await knex('members_current_subscription').first();
    if (alreadyPopulated) {
        logging_1.default.warn('members_current_subscription already populated, skipping backfill');
        return;
    }
    logging_1.default.info('Backfilling members_current_subscription');
    const result = await knex.raw(`
            INSERT INTO members_current_subscription (member_id, subscription_id)
            SELECT member_id, subscription_id
            FROM members_resolved_subscription
        `);
    // MySQL returns [ResultSetHeader, ...], SQLite returns result directly
    const count = Array.isArray(result) ? result[0]?.affectedRows : result?.changes;
    logging_1.default.info(`Backfilled ${count ?? 'unknown number of'} rows into members_current_subscription`);
}, async function down(knex) {
    logging_1.default.info('Clearing members_current_subscription');
    await knex('members_current_subscription').del();
});
