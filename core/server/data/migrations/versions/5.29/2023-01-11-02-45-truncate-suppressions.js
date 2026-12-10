"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Clearing suppressions table');
    await knex('suppressions').truncate();
}, async function down() {
    logging_1.default.info('Not doing anything - table has been truncated');
});
