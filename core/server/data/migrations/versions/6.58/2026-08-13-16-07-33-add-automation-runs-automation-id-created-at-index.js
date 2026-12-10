"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const table = 'automation_runs';
const compositeIndexColumns = ['automation_id', 'created_at'];
const foreignKeyIndexColumns = ['automation_id'];
const foreignKeyIndexName = 'automation_runs_automation_id_index';
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addIndex)(table, compositeIndexColumns, knex);
    // If this migration was rolled back (see `down`), we need to drop the
    // index it created.
    const indexes = await (0, commands_1.getIndexes)(table, knex);
    if (indexes.includes(foreignKeyIndexName)) {
        await (0, commands_1.dropIndex)(table, foreignKeyIndexColumns, knex);
    }
}, async function down(knex) {
    // Before this whole migration, MySQL had an implicit index on
    // `automation_id` because it was referenced by foreign keys. Adding the
    // composite index in `up` removes that, so we need to add it back if we
    // reverse the migration.
    await (0, commands_1.addIndex)(table, foreignKeyIndexColumns, knex);
    await (0, commands_1.dropIndex)(table, compositeIndexColumns, knex);
});
