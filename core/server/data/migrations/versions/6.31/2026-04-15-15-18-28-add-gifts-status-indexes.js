"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addIndex)('gifts', ['status', 'consumes_at'], knex);
    await (0, commands_1.addIndex)('gifts', ['status', 'expires_at'], knex);
}, async function down(knex) {
    await (0, commands_1.dropIndex)('gifts', ['status', 'consumes_at'], knex);
    await (0, commands_1.dropIndex)('gifts', ['status', 'expires_at'], knex);
});
