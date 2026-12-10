"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const table = 'products_benefits';
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // Nothing stopped a tier from being linked to the same benefit twice, and
    // a duplicate would make the next migration's unique constraint fail. The
    // grouped derived table is materialised, which lets MySQL delete from the
    // table it reads.
    const deleted = await knex(table)
        .whereNotIn('id', knex
        .select('keep_id')
        .from(knex(table).min('id as keep_id').groupBy('product_id', 'benefit_id').as('first_links')))
        .del();
    logging_1.default.info(`Deleted ${deleted} duplicate ${table} row(s)`);
}, async function down() {
    logging_1.default.info(`Not restoring duplicate ${table} rows`);
});
