"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Populating source from html in emails table');
    const affectedRows = await knex('emails').update({
        source: knex.ref('html'),
    });
    logging_1.default.info(`Updated ${affectedRows} rows with source html data`);
}, async function down() {
    // no-op: we don't want to remove the data
});
