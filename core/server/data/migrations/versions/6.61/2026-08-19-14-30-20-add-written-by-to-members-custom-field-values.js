"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const TABLE = 'members_custom_field_values';
// Who wrote the value that is here now: a type and an id, the way `actions` records an
// actor. The type is required because it is the namespace the id resolves in, and a value
// nobody can be traced to is not a record of provenance. The id is nullable for the one
// writer that resolves in no table — an import, until runs are tracked.
//
// Existing rows have a writer nobody can recover, so they go rather than get backfilled:
// the feature is behind the `membersCustomFields` flag with no released data, and adding
// a required column over them ends either in an error, as SQLite refuses one with no
// default, or in an invented writer wherever the engine supplies its own empty string.
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    if (!(await knex.schema.hasColumn(TABLE, 'written_by_type'))) {
        logging_1.default.info(`Clearing ${TABLE} of values with no recorded writer`);
        await knex(TABLE).del();
    }
}, async function down() {
    // Nothing to undo: the rows are gone, and dropping the columns below is what a
    // rollback is for.
}), (0, utils_1.createAddColumnMigration)(TABLE, 'written_by_type', {
    type: 'string',
    maxlength: 50,
    nullable: false,
}), (0, utils_1.createAddColumnMigration)(TABLE, 'written_by_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
}));
