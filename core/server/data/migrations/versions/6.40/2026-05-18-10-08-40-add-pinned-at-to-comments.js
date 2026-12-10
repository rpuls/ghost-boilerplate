"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const columnDefinition = {
    type: 'dateTime',
    nullable: true,
};
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    const hasPinnedAtColumn = await knex.schema.hasColumn('comments', 'pinned_at');
    if (hasPinnedAtColumn) {
        logging_1.default.warn('Adding comments.pinned_at column - skipping as column already exists');
    }
    else {
        logging_1.default.info('Adding comments.pinned_at column');
        await (0, commands_1.addColumn)('comments', 'pinned_at', knex, columnDefinition);
    }
    await (0, commands_1.addIndex)('comments', ['post_id', 'parent_id', 'pinned_at'], knex);
}, async function down(knex) {
    // The composite [post_id, parent_id, pinned_at] index is the only one
    // covering the post_id FK on comments. Add a single-column [post_id]
    // index back before dropping the composite, otherwise MySQL refuses
    // with "needed in a foreign key constraint".
    await (0, commands_1.addIndex)('comments', ['post_id'], knex);
    await (0, commands_1.dropIndex)('comments', ['post_id', 'parent_id', 'pinned_at'], knex);
    const hasPinnedAtColumn = await knex.schema.hasColumn('comments', 'pinned_at');
    if (!hasPinnedAtColumn) {
        logging_1.default.warn('Removing comments.pinned_at column - skipping as column does not exist');
        return;
    }
    logging_1.default.info('Removing comments.pinned_at column');
    await (0, commands_1.dropColumn)('comments', 'pinned_at', knex, columnDefinition);
});
