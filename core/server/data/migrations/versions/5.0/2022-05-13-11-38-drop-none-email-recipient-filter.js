"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // The 'none' value is no longer supported/used
    logging_1.default.info(`Updating posts with email_recipient_filter 'none' to 'all' and newsletter_id to null`);
    const affectedRows = await knex('posts')
        .update({
        email_recipient_filter: 'all',
        newsletter_id: null,
    })
        .where('email_recipient_filter', 'none');
    logging_1.default.info(`Updated ${affectedRows} posts' email_recipient_filter to 'all' and newsletter_id to null`);
}, async function down(knex) {
    // In previous versions, none meant that no email was sent.
    logging_1.default.info(`Updating posts' email_recipient_filter to 'none' if they have no newsletter`);
    const affectedRows = await knex('posts')
        .update('email_recipient_filter', 'none')
        .where('newsletter_id', null);
    logging_1.default.info(`Updated ${affectedRows} posts' email_recipient_filter to 'none'`);
});
