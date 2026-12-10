"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const errors_1 = require("@tryghost/errors");
const utils_1 = require("../../utils");
const DEFAULT_SLUG = 'default-automated-email';
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const existingWelcomeEmail = await knex('welcome_email_automations').first('id');
    if (!existingWelcomeEmail) {
        logging_1.default.info('No welcome email automations found, leaving default header fields enabled');
        return;
    }
    const defaultEmailDesignSetting = await knex('email_design_settings')
        .where({ slug: DEFAULT_SLUG })
        .first();
    if (!defaultEmailDesignSetting) {
        throw new errors_1.MigrationError({
            message: `Missing default email_design_settings row for slug: ${DEFAULT_SLUG}`,
        });
    }
    logging_1.default.info('Disabling default welcome email publication title and icon for existing sites');
    await knex('email_design_settings').where({ id: defaultEmailDesignSetting.id }).update({
        show_header_title: false,
        show_header_icon: false,
    });
}, async function down() {
    // no-op: we don't want to re-enable these fields and overwrite later user choices
});
