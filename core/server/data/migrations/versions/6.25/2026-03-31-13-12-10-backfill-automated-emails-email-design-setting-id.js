"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const errors_1 = require("@tryghost/errors");
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const DEFAULT_SLUG = 'default-automated-email';
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Backfilling automated_emails.email_design_setting_id');
    const defaultEmailDesignSetting = await knex('email_design_settings')
        .where({ slug: DEFAULT_SLUG })
        .first();
    if (!defaultEmailDesignSetting) {
        throw new errors_1.MigrationError({
            message: `Missing default email_design_settings row for slug: ${DEFAULT_SLUG}`,
        });
    }
    await knex('automated_emails').whereNull('email_design_setting_id').update({
        email_design_setting_id: defaultEmailDesignSetting.id,
    });
}, async function down(knex) {
    logging_1.default.info('Reverting automated_emails.email_design_setting_id backfill');
    const defaultEmailDesignSetting = await knex('email_design_settings')
        .where({ slug: DEFAULT_SLUG })
        .first();
    if (!defaultEmailDesignSetting) {
        logging_1.default.warn(`Default email_design_settings row not found for slug: ${DEFAULT_SLUG} — skipping revert`);
        return;
    }
    await knex('automated_emails')
        .where({ email_design_setting_id: defaultEmailDesignSetting.id })
        .update({
        email_design_setting_id: null,
    });
});
