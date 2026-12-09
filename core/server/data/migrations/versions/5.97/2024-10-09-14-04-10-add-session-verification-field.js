"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding verified property to sessions');
    await knex.raw(`
            UPDATE sessions
            SET session_data = JSON_SET(session_data, '$.verified', 'true')
            WHERE JSON_VALID(session_data);
        `);
}, async function down(knex) {
    logging_1.default.info('Removing verified property from sessions');
    await knex.raw(`
            UPDATE sessions
            SET session_data = JSON_REMOVE(session_data, '$.verified')
            WHERE JSON_VALID(session_data);
        `);
});
