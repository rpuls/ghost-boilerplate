"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Altering length of redirects.from');
    await knex.schema.alterTable('redirects', function (table) {
        table.string('from', 191).notNullable().alter();
    });
}, async function down(knex) {
    logging_1.default.info('Reverting length of redirects.from');
    await knex.schema.alterTable('redirects', function (table) {
        table.string('from', 191).notNullable().alter();
    });
});
