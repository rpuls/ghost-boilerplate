"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const table = 'email_recipients';
const compositeIndexName = 'email_recipients_member_id_opened_at_email_id_index';
// The (member_id, opened_at, email_id) index added in the previous migration
// has member_id as its leading column, so it serves every lookup the
// single-column member_id index did. Only drop the old index once the
// composite one is in place, so member_id lookups never lose index coverage.
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    const indexes = await (0, commands_1.getIndexes)(table, knex);
    if (!indexes.includes(compositeIndexName)) {
        logging_1.default.warn(`Skipping dropping index for 'member_id' in table '${table}' - ${compositeIndexName} does not exist`);
        return;
    }
    await (0, commands_1.dropIndex)(table, ['member_id'], knex);
}, async function down(knex) {
    await (0, commands_1.addIndex)(table, ['member_id'], knex);
});
