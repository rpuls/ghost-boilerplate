"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
async function dropUpdatedBy(knex, table) {
    const hasUpdatedBy = await knex.schema.hasColumn(table, 'updated_by');
    if (hasUpdatedBy) {
        logging_1.default.info(`Dropping updated_by from ${table}`);
        await knex.schema.alterTable(table, function (t) {
            t.dropColumn('updated_by');
        });
    }
    else {
        logging_1.default.info(`${table} does not have updated_by - skipping`);
    }
}
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Dropping updated_by from all tables');
    await dropUpdatedBy(knex, 'posts');
    await dropUpdatedBy(knex, 'users');
    await dropUpdatedBy(knex, 'roles');
    await dropUpdatedBy(knex, 'permissions');
    await dropUpdatedBy(knex, 'settings');
    await dropUpdatedBy(knex, 'tags');
    await dropUpdatedBy(knex, 'invites');
    await dropUpdatedBy(knex, 'integrations');
    await dropUpdatedBy(knex, 'webhooks');
    await dropUpdatedBy(knex, 'api_keys');
    await dropUpdatedBy(knex, 'members');
    await dropUpdatedBy(knex, 'labels');
    await dropUpdatedBy(knex, 'members_stripe_customers');
    await dropUpdatedBy(knex, 'members_stripe_customers_subscriptions');
    await dropUpdatedBy(knex, 'emails');
    await dropUpdatedBy(knex, 'snippets');
    logging_1.default.info('updated_by dropped from all tables');
}, async function down() {
    // Major version migrations are not reversible
    logging_1.default.warn('Reverting removal of updated_by is not supported');
});
