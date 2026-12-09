"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const MIGRATION_USER = 1;
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding Ghost ActivityPub integration');
    const existing = await knex
        .select('id')
        .from('integrations')
        .where('slug', '=', 'ghost-activitypub')
        .andWhere('type', '=', 'internal')
        .first();
    if (existing) {
        logging_1.default.warn('Found existing Ghost ActivityPub integration');
        return;
    }
    await knex
        .insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'internal',
        slug: 'ghost-activitypub',
        name: 'Ghost ActivityPub',
        description: 'Internal Integration for ActivityPub',
        created_at: knex.raw('current_timestamp'),
        created_by: MIGRATION_USER,
    })
        .into('integrations');
}, async function down(knex) {
    logging_1.default.info('Removing Ghost ActivityPub integration');
    await knex
        .del()
        .from('integrations')
        .where('slug', '=', 'ghost-activitypub')
        .andWhere('type', '=', 'internal');
});
