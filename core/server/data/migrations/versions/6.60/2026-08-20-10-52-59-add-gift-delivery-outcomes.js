"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
const addProviderMessageIdIndex = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addIndex)('gift_deliveries', ['email_provider_message_id'], knex, { length: 31 });
}, async function down(knex) {
    await (0, commands_1.dropIndex)('gift_deliveries', ['email_provider_message_id'], knex);
});
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('gift_deliveries', 'outcome', {
    type: 'string',
    maxlength: 50,
    nullable: false,
    defaultTo: 'unknown',
    validations: {
        isIn: [['unknown', 'delivered', 'temporary_failed', 'permanent_failed']],
    },
}), (0, utils_1.createAddColumnMigration)('gift_deliveries', 'outcome_at', {
    type: 'dateTime',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('gift_deliveries', 'outcome_error', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
}), addProviderMessageIdIndex);
