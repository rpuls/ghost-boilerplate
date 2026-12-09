"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const membersWithSuppressedEmails = await knex
        .select('members.id')
        .from('members')
        .innerJoin('suppressions', 'members.email', 'suppressions.email');
    if (membersWithSuppressedEmails.length === 0) {
        logging_1.default.info('No emails suppressions found');
        return;
    }
    else {
        logging_1.default.info(`Unsubscribing ${membersWithSuppressedEmails.length} members from newsletters due to email suppressions`);
    }
    await knex('members_newsletters')
        .whereIn('member_id', membersWithSuppressedEmails.map((member) => member.id))
        .del();
}, async function down() {
    logging_1.default.info('Not repopulating members_newsletters');
});
