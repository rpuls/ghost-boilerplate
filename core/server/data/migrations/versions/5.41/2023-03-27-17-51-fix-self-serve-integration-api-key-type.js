"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const errors_1 = require("@tryghost/errors");
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Updating Admin API key for "Self-Serve Migration Integration"');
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
    const existingKey = await knex('api_keys')
        .where({
        integration_id: integration.id,
        type: 'core',
    })
        .first();
    if (!existingKey) {
        logging_1.default.warn('Admin API key for "Self-Serve Migration Integration" with type "core" does not exists');
        return;
    }
    logging_1.default.info(`Updating API key type to "admin" for "Self-Serve Migration Integration" ${existingKey.id}`);
    await knex('api_keys').update('type', 'admin').where('id', existingKey.id);
}, async function down() {
    // noop as previous state was incorrect
});
