"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const SOURCE_TABLE = 'welcome_email_automated_emails';
const TARGET_TABLE = 'email_design_settings';
const SENDER_FIELDS = ['sender_name', 'sender_email', 'sender_reply_to'];
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const rows = await knex(SOURCE_TABLE)
        .select(['id', 'email_design_setting_id', ...SENDER_FIELDS])
        .whereNotNull('sender_name')
        .orWhereNotNull('sender_email')
        .orWhereNotNull('sender_reply_to');
    if (!rows.length) {
        logging_1.default.info('No welcome email sender details found to backfill');
        return;
    }
    logging_1.default.info(`Backfilling welcome email sender details for ${rows.length} rows`);
    // Only 2 rows exist (free + paid welcome emails), so sequential iteration is fine
    // eslint-disable-next-line no-restricted-syntax
    for (const row of rows) {
        const existingSettings = await knex(TARGET_TABLE)
            .where({ id: row.email_design_setting_id })
            .first(['id', ...SENDER_FIELDS]);
        if (!existingSettings) {
            logging_1.default.warn(`Skipping welcome email ${row.id} sender details backfill - email design settings row ${row.email_design_setting_id} does not exist`);
            continue;
        }
        const attrs = SENDER_FIELDS.reduce((memo, field) => {
            if (existingSettings[field] === null && row[field] !== null) {
                memo[field] = row[field];
            }
            return memo;
        }, {});
        if (!Object.keys(attrs).length) {
            logging_1.default.info(`Skipping welcome email ${row.id} sender details backfill - no missing sender details to copy`);
            continue;
        }
        logging_1.default.info(`Backfilling welcome email ${row.id} sender details to email design settings row ${row.email_design_setting_id}`);
        await knex(TARGET_TABLE).where({ id: row.email_design_setting_id }).update(attrs);
    }
}, async function down() {
    logging_1.default.info('Skipping rollback for welcome email sender details backfill');
});
