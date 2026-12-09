"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Setting email_disabled to true for all members that have their email on the suppression list');
    await knex('members').join('suppressions', 'members.email', 'suppressions.email').update({
        email_disabled: true,
    });
}, async function down(knex) {
    logging_1.default.info('Setting email_disabled to false for all members');
    await knex('members').update({
        email_disabled: false,
    });
});
