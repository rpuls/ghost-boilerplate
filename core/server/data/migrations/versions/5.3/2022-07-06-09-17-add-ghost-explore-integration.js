"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const MIGRATION_USER = 1;
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Creating Ghost Explore Integration');
    const existingIntegration = await knex('integrations')
        .where({
        name: 'Ghost Explore',
        slug: 'ghost-explore',
    })
        .first();
    if (existingIntegration) {
        logging_1.default.warn('Integration already exists, skipping');
        return;
    }
    await knex('integrations').insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'internal',
        name: 'Ghost Explore',
        description: 'Internal Integration for the Ghost Explore directory',
        slug: 'ghost-explore',
        created_at: knex.raw('current_timestamp'),
        created_by: MIGRATION_USER,
    });
}, async function down(knex) {
    logging_1.default.info('Deleting Ghost Explore Integration');
    await knex('integrations')
        .where({
        type: 'internal',
        name: 'Ghost Explore',
        slug: 'ghost-explore',
    })
        .del();
});
