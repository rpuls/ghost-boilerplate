"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const table = 'products_benefits';
const uniqueColumns = ['product_id', 'benefit_id'];
const leftoverIndexName = 'products_benefits_product_id_index';
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addUnique)(table, uniqueColumns, knex);
    // A previous down() leaves a standalone index behind (see below). InnoDB
    // drops the index it created for the foreign key itself once the
    // composite unique can serve the constraint, but not one we created, so
    // drop it here to keep a rolled-back-and-remigrated database in the same
    // shape as every other one.
    const indexes = await (0, commands_1.getIndexes)(table, knex);
    if (indexes.includes(leftoverIndexName)) {
        await (0, commands_1.dropIndex)(table, ['product_id'], knex);
    }
}, async function down(knex) {
    try {
        await (0, commands_1.dropUnique)(table, uniqueColumns, knex);
    }
    catch (err) {
        // The composite unique ends up as the only index covering the
        // product_id FK: fresh installs create it that way, and on upgrades
        // InnoDB drops the FK's own index once the composite can serve the
        // constraint. MySQL won't drop the last index a foreign key depends on,
        // so re-add a single-column one when it objects.
        if (err.code === 'ER_DROP_INDEX_FK') {
            logging_1.default.warn(`Cannot drop unique constraint over ${table}(product_id, benefit_id) while it backs the foreign key, re-adding index for product_id`);
            await (0, commands_1.addIndex)(table, ['product_id'], knex);
            await (0, commands_1.dropUnique)(table, uniqueColumns, knex);
            return;
        }
        throw err;
    }
});
