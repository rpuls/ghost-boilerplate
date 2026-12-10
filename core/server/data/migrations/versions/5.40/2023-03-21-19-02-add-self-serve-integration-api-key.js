"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const errors_1 = require("@tryghost/errors");
const logging_1 = __importDefault(require("@tryghost/logging"));
const security_1 = __importDefault(require("@tryghost/security"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const MIGRATION_USER = 1;
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding Admin API key for "Self-Serve Migration Integration"');
    const integration = await knex('integrations')
        .where({
        slug: 'self-serve-migration',
        name: 'Self-Serve Migration Integration',
    })
        .first();
    if (!integration) {
        throw new errors_1.InternalServerError({
            message: 'Could not find "Self-Serve Migration Integration"',
        });
    }
    const role = await knex('roles')
        .where({
        name: 'Self-Serve Migration Integration',
    })
        .first();
    if (!role) {
        throw new errors_1.InternalServerError({
            message: 'Could not find "Self-Serve Migration Integration" Role',
        });
    }
    const existingKey = await knex('api_keys')
        .where({
        integration_id: integration.id,
        role_id: role.id,
    })
        .first();
    if (existingKey) {
        logging_1.default.warn('Admin API key for "Self-Serve Migration Integration" already exists');
        return;
    }
    await knex('api_keys').insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'admin',
        secret: security_1.default.secret.create('admin'),
        role_id: role.id,
        integration_id: integration.id,
        created_at: knex.raw('current_timestamp'),
        created_by: MIGRATION_USER,
    });
}, async function down(knex) {
    logging_1.default.info('Removing "Self-Serve Migration Integration" API key');
    const integration = await knex('integrations')
        .where({
        slug: 'self-serve-migration',
        type: 'core',
        name: 'Self-Serve Migration Integration',
    })
        .first();
    const role = await knex('roles')
        .where({
        name: 'Self-Serve Migration Integration',
    })
        .first();
    if (!role || !integration) {
        logging_1.default.warn('Could not delete "Self-Serve Migration Integration" API key');
        return;
    }
    logging_1.default.info('Deleting "Self-Serve Migration Integration" API Key');
    await knex('api_keys')
        .where({
        integration_id: integration.id,
        role_id: role.id,
    })
        .del();
});
