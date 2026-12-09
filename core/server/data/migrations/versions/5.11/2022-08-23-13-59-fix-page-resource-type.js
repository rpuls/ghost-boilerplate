"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info(`Changing Action event 'page' resource_type to 'post'`);
    const affectedRows = await knex('actions')
        .update({
        resource_type: 'post',
        context: JSON.stringify({
            type: 'page',
        }),
    })
        .where('resource_type', 'page');
    logging_1.default.info(`Updated ${affectedRows} Action events from 'page' to 'post'`);
}, async function down() {
    // no-op: we don't want to put `pages` back as a resource type
});
