"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Resetting automation email analytics counts');
    const updatedRevisions = await knex('automation_action_revisions').update({
        email_sent_count: null,
        email_opened_count: null,
        email_clicked_count: null,
    });
    logging_1.default.info(`Reset automation email analytics counts for ${updatedRevisions} action revisions`);
    const deletedRecipients = await knex('automated_email_recipients')
        .whereNotNull('automation_action_revision_id')
        .del();
    logging_1.default.info(`Deleted ${deletedRecipients} automation email recipient rows`);
}, async function down() {
    logging_1.default.info('Skipping rollback for automation email analytics reset');
});
