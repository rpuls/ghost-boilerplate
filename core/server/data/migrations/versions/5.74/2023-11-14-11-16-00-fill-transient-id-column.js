"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Setting transient_id column to email');
    const updatedRows = await knex('members').update('transient_id', knex.raw('email'));
    logging_1.default.info(`Updated ${updatedRows} members with transient_id = email`);
}, async function down() {
    // Not required
});
