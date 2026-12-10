"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const rows = await knex
        .pluck('m.id')
        .from('members AS m')
        .innerJoin('suppressions AS s', 'm.email', '=', 's.email');
    if (rows.length === 0) {
        logging_1.default.info(`No suppressed emails found - skipping migration`);
        return;
    }
    logging_1.default.info(`Unsubscribing ${rows.length} members from all newsletters`);
    await knex('members_newsletters').whereIn('member_id', rows).del();
}, async function down() {
    // We don't have enough information to do anything here.
});
