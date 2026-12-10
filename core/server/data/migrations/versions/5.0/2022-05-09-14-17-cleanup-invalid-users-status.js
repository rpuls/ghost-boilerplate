"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info(`Updating users with invalid statuses to 'inactive'`);
    const affectedRows = await knex('users')
        .update('status', 'inactive')
        .whereNotIn('status', [
        'active',
        'inactive',
        'locked',
        'warn-1',
        'warn-2',
        'warn-3',
        'warn-4',
    ]);
    logging_1.default.info(`Updated ${affectedRows} users with invalid statuses to 'inactive'`);
}, async function down() {
    // no-op: we don't want to revert users back to an invalid status
});
