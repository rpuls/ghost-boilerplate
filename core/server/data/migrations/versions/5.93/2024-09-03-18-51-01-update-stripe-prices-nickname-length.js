"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const database_info_1 = __importDefault(require("@tryghost/database-info"));
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    if (database_info_1.default.isSQLite(knex)) {
        logging_1.default.warn('Skipping migration for SQLite3');
        return;
    }
    logging_1.default.info('Changing stripe_prices.nickname column from VARCHAR(50) to VARCHAR(255)');
    await knex.schema.alterTable('stripe_prices', function (table) {
        table.string('nickname', 255).alter();
    });
}, async function down() {
    logging_1.default.warn('Not changing stripe_prices.nickname column');
});
