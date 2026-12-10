"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
// For DDL - schema changes
// const {createNonTransactionalMigration} = require('../../utils');
// For DML - data changes
// const {createTransactionalMigration} = require('../../utils');
// Or use a specific helper
// const {addTable, createAddColumnMigration} = require('../../utils');
exports.default = (0, utils_1.createTransactionalMigration)(async function up() {
    // don't do anything
    // we don't want to change the active theme automatically
}, async function down(knex) {
    // If the active theme is `source`, we want to revert the active theme to `casper`
    // `source` is introduced in 5.67, so it does not exist in < 5.67
    // Without this change, rolling back from 5.67 to < 5.67 results in an error:
    // The currently active theme "source" is missing.
    const rows = await knex
        .select('value')
        .from('settings')
        .where({ key: 'active_theme', value: 'source' });
    if (rows.length === 0) {
        logging_1.default.info(`Currently installed theme is not source - skipping migration`);
        return;
    }
    logging_1.default.info(`Resetting the active theme to casper`);
    await knex('settings').where('key', 'active_theme').update({ value: 'casper' });
});
