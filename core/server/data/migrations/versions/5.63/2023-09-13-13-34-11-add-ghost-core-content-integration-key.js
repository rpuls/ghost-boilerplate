"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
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
const coreContentIntegration = {
    slug: 'ghost-core-content',
    name: 'Ghost Core Content API',
    description: 'Internal Content API integration for Admin access',
    type: 'core',
};
const addIntegrationContentKey = async (knex, integration) => {
    const message = `Adding "${integration.name}" integration content key`;
    const existingIntegration = await knex('integrations')
        .select('id')
        .where({
        slug: integration.slug,
    })
        .first();
    if (!existingIntegration) {
        throw new errors_1.InternalServerError({
            message: `Could not find "${integration.name}" integration`,
        });
    }
    const existing = await knex('api_keys')
        .select('id')
        .where('integration_id', existingIntegration.id)
        .where('type', 'content')
        .first();
    if (existing?.id) {
        logging_1.default.warn(`Skipping ${message} - already exists`);
        return;
    }
    logging_1.default.info(message);
    await knex('api_keys').insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'content',
        secret: security_1.default.secret.create('content'),
        role_id: null,
        integration_id: existingIntegration.id,
        created_at: knex.raw('current_timestamp'),
        created_by: MIGRATION_USER,
    });
};
const removeIntegrationContentKey = async (knex, integration) => {
    const message = `Removing "${integration.name}" integration content key`;
    const existingIntegration = await knex('integrations')
        .select('id')
        .where({
        slug: integration.slug,
    })
        .first();
    if (!existingIntegration?.id) {
        logging_1.default.warn(`Skipping ${message} - integration does not exist`);
        return;
    }
    const existing = await knex('api_keys')
        .select('id')
        .where({
        integration_id: existingIntegration.id,
        type: 'content',
    })
        .first();
    if (!existing?.id) {
        logging_1.default.warn(`Skipping ${message} - content key does not exist`);
        return;
    }
    logging_1.default.info(message);
    await knex('api_keys').where('id', existing.id).del();
};
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    await addIntegrationContentKey(knex, coreContentIntegration);
}, async function down(knex) {
    await removeIntegrationContentKey(knex, coreContentIntegration);
});
