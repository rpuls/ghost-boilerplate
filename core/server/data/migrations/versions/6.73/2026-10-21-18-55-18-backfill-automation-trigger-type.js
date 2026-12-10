"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const updatedRows = await knex('automations')
        .whereNull('trigger_type')
        .update({ trigger_type: 'membership_started' });
    logging_1.default.info(`Set trigger type for ${updatedRows} automations`);
}, async function down() {
    logging_1.default.info('Keeping automation trigger types until column rollback');
});
