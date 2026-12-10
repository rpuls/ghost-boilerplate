"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// A segment's `updated_at` was null until the segment was first renamed. It is now the time the
// segment was added until then, so that it is never null and a segment has been edited when it is
// later than `created_at`. This gives each segment that has never been renamed its `created_at`.
// A segment that has a time keeps it, so running the migration again changes nothing.
const TABLE = 'segments';
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const unedited = await knex(TABLE)
        .whereNull('updated_at')
        .update({ updated_at: knex.ref('created_at') });
    if (unedited === 0) {
        logging_1.default.info('Every segment has an updated_at, so none are set');
        return;
    }
    logging_1.default.info(`Set updated_at to created_at for ${unedited} segments never renamed`);
}, async function down() {
    logging_1.default.info('Keeping segment updated_at times until the column is made nullable');
});
