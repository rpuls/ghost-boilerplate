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
    logging_1.default.info('Creating "Self-Serve Migration Integration"');
    const existingIntegration = await knex('integrations')
        .where({
        name: 'Self-Serve Migration Integration',
        slug: 'self-serve-migration',
    })
        .first();
    if (existingIntegration) {
        logging_1.default.warn('Integration already exists, skipping');
        return;
    }
    await knex('integrations').insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'core',
        name: 'Self-Serve Migration Integration',
        description: 'Core Integration for the Self-Serve migration tool',
        slug: 'self-serve-migration',
        created_at: knex.raw('current_timestamp'),
        created_by: MIGRATION_USER,
    });
}, async function down(knex) {
    logging_1.default.info('Deleting "Self-Serve Migration Integration"');
    await knex('integrations')
        .where({
        type: 'core',
        name: 'Self-Serve Migration Integration',
        slug: 'self-serve-migration',
    })
        .del();
});
