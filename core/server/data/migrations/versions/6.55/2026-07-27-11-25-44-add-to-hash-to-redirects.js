"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const uniqueColumns = ['automation_action_revision_id', 'to_hash'];
const leftoverIndexName = 'redirects_automation_action_revision_id_index';
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('redirects', 'to_hash', {
    type: 'binary',
    maxlength: 32,
    nullable: true,
}, { algorithm: 'auto' }), (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addUnique)('redirects', uniqueColumns, knex);
    // A previous down() leaves a standalone index behind (see below).
    // InnoDB drops the index it created for the foreign key itself once
    // the composite unique can serve the constraint, but not one we
    // created, so drop it here to keep a rolled-back-and-remigrated
    // database in the same shape as every other one.
    const indexes = await (0, commands_1.getIndexes)('redirects', knex);
    if (indexes.includes(leftoverIndexName)) {
        await (0, commands_1.dropIndex)('redirects', ['automation_action_revision_id'], knex);
    }
}, async function down(knex) {
    try {
        await (0, commands_1.dropUnique)('redirects', uniqueColumns, knex);
    }
    catch (err) {
        // The composite unique ends up as the only index covering the
        // automation_action_revision_id FK: fresh installs create it
        // that way, and on upgrades InnoDB drops the FK's own index
        // once the composite can serve the constraint. MySQL won't
        // drop the last index a foreign key depends on, so re-add a
        // single-column one when it objects.
        if (err.code === 'ER_DROP_INDEX_FK') {
            logging_1.default.warn('Cannot drop unique constraint over redirects(automation_action_revision_id, to_hash) while it backs the foreign key, re-adding index for automation_action_revision_id');
            await (0, commands_1.addIndex)('redirects', ['automation_action_revision_id'], knex);
            await (0, commands_1.dropUnique)('redirects', uniqueColumns, knex);
            return;
        }
        throw err;
    }
}));
