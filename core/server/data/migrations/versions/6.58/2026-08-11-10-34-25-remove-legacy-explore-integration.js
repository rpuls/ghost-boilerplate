"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const INTEGRATION = {
    type: 'core',
    name: 'Ghost Explore',
    slug: 'ghost-explore',
    description: 'Built-in Ghost Explore integration',
};
const ROLE = {
    name: 'Ghost Explore Integration',
    description: 'Internal Integration for the Ghost Explore directory',
};
const PERMISSION = {
    name: 'Read explore data',
    action: 'read',
    object: 'explore',
};
// Mirrors the roles the permission was originally granted to in 5.3
const PERMISSION_ROLES = ['Administrator', 'Admin Integration', ROLE.name];
// `createRemovePermissionMigration` only unlinks the permission from roles, so any direct
// user grant would be left pointing at a deleted permission. Ghost only ever grants this
// via roles, so there is nothing to restore on the way back down.
const removeDirectUserGrants = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const permission = await knex('permissions')
        .where({
        name: PERMISSION.name,
        action_type: PERMISSION.action,
        object_type: PERMISSION.object,
    })
        .first();
    if (!permission) {
        logging_1.default.warn(`Skipping cleanup of direct "${PERMISSION.name}" user grants - the permission does not exist`);
        return;
    }
    const removed = await knex('permissions_users').where('permission_id', permission.id).del();
    logging_1.default.info(`Removed ${removed} direct "${PERMISSION.name}" user grants`);
}, async function down() {
    logging_1.default.info(`Skipping restore of direct "${PERMISSION.name}" user grants - Ghost only grants it via roles`);
});
const removeIntegration = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const integration = await knex('integrations')
        .select('id')
        .where('slug', INTEGRATION.slug)
        .first();
    if (!integration) {
        logging_1.default.warn(`Skipping removal of ${INTEGRATION.slug} integration - it does not exist`);
        return;
    }
    await knex('api_keys').where('integration_id', integration.id).del();
    await knex('integrations').where('id', integration.id).del();
    logging_1.default.info(`Removed ${INTEGRATION.slug} integration and API keys`);
}, async function down(knex) {
    const existing = await knex('integrations')
        .select('id')
        .where('slug', INTEGRATION.slug)
        .first();
    if (existing) {
        logging_1.default.warn(`Skipping restore of ${INTEGRATION.slug} integration - it already exists`);
        return;
    }
    await knex('integrations').insert({
        id: new bson_objectid_1.default().toHexString(),
        ...INTEGRATION,
        created_at: knex.raw('CURRENT_TIMESTAMP'),
        updated_at: knex.raw('CURRENT_TIMESTAMP'),
    });
    // Deliberately no API key: the original secret is unrecoverable, and a rollback is
    // about getting the schema back to what the previous version expects rather than
    // reconnecting Explore - ghost.org stopped calling this endpoint long ago. Anyone
    // who needs Admin API access should create a custom integration instead.
    logging_1.default.info(`Restored ${INTEGRATION.slug} integration without an API key`);
});
const removeRole = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const role = await knex('roles').select('id').where('name', ROLE.name).first();
    if (!role) {
        logging_1.default.warn(`Skipping removal of ${ROLE.name} role - it does not exist`);
        return;
    }
    await knex('api_keys').where('role_id', role.id).del();
    await knex('permissions_roles').where('role_id', role.id).del();
    await knex('roles_users').where('role_id', role.id).del();
    await knex('roles').where('id', role.id).del();
    logging_1.default.info(`Removed ${ROLE.name} role`);
}, async function down(knex) {
    const existing = await knex('roles').select('id').where('name', ROLE.name).first();
    if (existing) {
        logging_1.default.warn(`Skipping restore of ${ROLE.name} role - it already exists`);
        return;
    }
    await knex('roles').insert({
        id: new bson_objectid_1.default().toHexString(),
        ...ROLE,
        created_at: knex.raw('CURRENT_TIMESTAMP'),
        updated_at: knex.raw('CURRENT_TIMESTAMP'),
    });
    logging_1.default.info(`Restored ${ROLE.name} role`);
});
// Down migrations run in reverse, so the role is restored before the permission that has
// to be linked back to it
exports.default = (0, utils_1.combineTransactionalMigrations)(removeDirectUserGrants, (0, utils_1.createRemovePermissionMigration)(PERMISSION, PERMISSION_ROLES), removeIntegration, removeRole);
