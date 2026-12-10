"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
// For DDL - schema changes
// const {createNonTransactionalMigration} = require('../../utils');
// For DML - data changes
const utils_1 = require("../../utils");
// Or use a specific helper
// const {addTable, createAddColumnMigration} = require('../../utils');
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    try {
        // find the existing donations_suggested_amount setting
        const existingSuggestedAmount = await knex('settings')
            .where({ key: 'donations_suggested_amount' })
            .first();
        // previous default is '0', if it's been set to something else we don't want to change it
        if (existingSuggestedAmount.value !== '0') {
            logging_1.default.info('donations_suggested_amount setting does not have previous default of 0, skipping migration');
            return;
        }
        // new default is '500', update the setting
        logging_1.default.info('Updating donations_suggested_amount default setting to 500');
        await knex('settings').where({ key: 'donations_suggested_amount' }).update({ value: '500' });
    }
    catch (error) {
        logging_1.default.error(`Error updating donations_suggested_amount setting: ${error.message}`);
    }
}, async function down() {
    // no-op
    // we can't guarantee that a suggested amount of 500 now isn't
    // something that was set explicitly
});
