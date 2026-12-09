"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info(`Updating posts with invalid statuses to 'draft'`);
    const affectedRows = await knex('posts')
        .update('status', 'draft')
        .whereNotIn('status', ['published', 'draft', 'scheduled', 'sent']);
    logging_1.default.info(`Updated ${affectedRows} posts with invalid statuses to 'draft'`);
}, async function down() {
    // no-op: we don't want to set posts back to invalid statuses
});
