"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const security_1 = __importDefault(require("@tryghost/security"));
const utils_1 = require("../../utils");
const frontendIntegration = {
    slug: 'ghost-internal-frontend',
    name: 'Ghost Internal Frontend',
    description: 'Internal frontend integration',
    type: 'internal',
};
const addInternalIntegrationAndKey = async (knex, integration) => {
    const message = `Adding ${integration.name} integration`;
    const existing = await knex('integrations').select('id').where('slug', integration.slug).first();
    if (existing && existing.id) {
        logging_1.default.warn(`Skipping ${message}`);
        return;
    }
    const now = knex.raw('CURRENT_TIMESTAMP');
    integration.id = (0, bson_objectid_1.default)().toHexString();
    integration.created_at = now;
    integration.created_by = 1;
    await knex('integrations').insert(integration);
    const contentKey = {
        id: (0, bson_objectid_1.default)().toHexString(),
        type: 'content',
        secret: security_1.default.secret.create('content'),
        role_id: null,
        integration_id: integration.id,
        created_at: now,
        created_by: 1,
    };
    logging_1.default.info(message);
    await knex('api_keys').insert(contentKey);
};
const removeInternalIntegrationAndKey = async (knex, integration) => {
    const message = `Removing ${integration.name} integration`;
    const existing = await knex('integrations').select('id').where('slug', integration.slug).first();
    if (!existing) {
        logging_1.default.warn(`Skipping ${message}`);
        return;
    }
    logging_1.default.info(message);
    await knex('api_keys').where('integration_id', existing.id).delete();
    await knex('integrations').where('id', existing.id).delete();
};
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    await addInternalIntegrationAndKey(knex, frontendIntegration);
}, async function down(knex) {
    await removeInternalIntegrationAndKey(knex, frontendIntegration);
});
