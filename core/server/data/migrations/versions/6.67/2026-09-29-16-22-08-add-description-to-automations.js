"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('automations', 'description', {
    type: 'string',
    maxlength: 2000,
    nullable: false,
    defaultTo: '',
}), (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    const freeMembersUpdated = await knex('automations')
        .where('slug', 'member-welcome-email-free')
        .update({ description: 'Welcome new free members after they sign up.' });
    const paidMembersUpdated = await knex('automations')
        .where('slug', 'member-welcome-email-paid')
        .update({ description: 'Welcome new paid members after they start their subscription.' });
    logging_1.default.info(`Set descriptions for ${freeMembersUpdated + paidMembersUpdated} automations`);
}, async function down() {
    logging_1.default.info('Keeping automation descriptions');
}));
