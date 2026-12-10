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
    logging_1.default.info('Creating "Ghost Explore Integration" role');
    const existingRole = await knex('roles')
        .where({
        name: 'Ghost Explore Integration',
    })
        .first();
    if (existingRole) {
        logging_1.default.warn('"Ghost Explore Integration" role already exists, skipping');
        return;
    }
    await knex('roles').insert({
        id: new bson_objectid_1.default().toHexString(),
        name: 'Ghost Explore Integration',
        description: 'Internal Integration for the Ghost Explore directory',
        created_by: MIGRATION_USER,
        created_at: knex.raw('current_timestamp'),
    });
}, async function down(knex) {
    logging_1.default.info('Deleting role "Ghost Explore Integration"');
    await knex('roles')
        .where({
        name: 'Ghost Explore Integration',
    })
        .del();
});
