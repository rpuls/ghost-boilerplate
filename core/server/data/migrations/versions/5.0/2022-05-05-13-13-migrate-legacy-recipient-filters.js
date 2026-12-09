"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(transaction) {
    const postsFreeCount = await transaction('posts')
        .where('email_recipient_filter', 'free')
        .update('email_recipient_filter', 'status:free');
    logging_1.default.info(`Migrated ${postsFreeCount} posts with 'email_recipient_filter' = 'free' to 'status:free'`);
    const postsPaidCount = await transaction('posts')
        .where('email_recipient_filter', 'paid')
        .update('email_recipient_filter', 'status:-free');
    logging_1.default.info(`Migrated ${postsPaidCount} posts with 'email_recipient_filter' = 'paid' to 'status:-free'`);
    const emailsFreeCount = await transaction('emails')
        .where('recipient_filter', 'free')
        .update('recipient_filter', 'status:free');
    logging_1.default.info(`Migrated ${emailsFreeCount} emails with 'recipient_filter' = 'free' to 'status:free'`);
    const emailsPaidCount = await transaction('emails')
        .where('recipient_filter', 'paid')
        .update('recipient_filter', 'status:-free');
    logging_1.default.info(`Migrated ${emailsPaidCount} emails with 'recipient_filter' = 'paid' to 'status:-free'`);
}, async function down() {
    // no-op: we don't want to migrate values back to the old-style
    // when they are supported anyway
});
