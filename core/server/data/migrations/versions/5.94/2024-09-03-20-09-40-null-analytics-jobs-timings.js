"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
// For DML - data changes
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    try {
        await knex('jobs')
            .whereIn('name', [
            'email-analytics-latest-opened',
            'email-analytics-latest-others',
            'email-analytics-missing',
        ])
            .del();
    }
    catch (error) {
        logging_1.default.info(`Failed to delete email analytics jobs: ${error.message}`);
    }
}, 
// down is a no-op
async function down() { });
