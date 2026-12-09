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
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding Admin API key for Transistor integration');
    const integration = await knex('integrations')
        .where({
        slug: 'transistor',
        type: 'builtin',
    })
        .first();
    if (!integration) {
        throw new errors_1.InternalServerError({
            message: 'Could not find Transistor integration',
        });
    }
    const role = await knex('roles')
        .where({
        name: 'Admin Integration',
    })
        .first();
    if (!role) {
        throw new errors_1.InternalServerError({
            message: 'Could not find Admin Integration role',
        });
    }
    const existingKey = await knex('api_keys')
        .where({
        integration_id: integration.id,
        type: 'admin',
    })
        .first();
    if (existingKey) {
        logging_1.default.warn('Admin API key already exists for Transistor integration');
        return;
    }
    await knex('api_keys').insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'admin',
        secret: security_1.default.secret.create('admin'),
        role_id: role.id,
        integration_id: integration.id,
        created_at: knex.raw('current_timestamp'),
    });
}, async function down(knex) {
    logging_1.default.info('Removing Transistor API key');
    const integration = await knex('integrations')
        .where({
        slug: 'transistor',
        type: 'builtin',
    })
        .first();
    if (!integration) {
        logging_1.default.warn('Could not find Transistor integration');
        return;
    }
    await knex('api_keys')
        .where({
        integration_id: integration.id,
        type: 'admin',
    })
        .del();
});
