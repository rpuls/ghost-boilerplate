"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Creating built in collections');
    const existingLatestCollection = await knex('collections')
        .where({
        slug: 'latest',
    })
        .first();
    if (existingLatestCollection) {
        logging_1.default.warn('Latest collection already exists, skipping');
    }
    else {
        await knex('collections').insert({
            id: new bson_objectid_1.default().toHexString(),
            title: 'Latest',
            slug: 'latest',
            description: 'All posts',
            type: 'automatic',
            filter: '',
            created_at: knex.raw('current_timestamp'),
        });
    }
    const existingFeaturedCollection = await knex('collections')
        .where({
        slug: 'featured',
    })
        .first();
    if (existingFeaturedCollection) {
        logging_1.default.warn('Featured collection already exists, skipping');
    }
    else {
        await knex('collections').insert({
            id: new bson_objectid_1.default().toHexString(),
            title: 'Featured',
            slug: 'featured',
            description: 'Featured posts',
            type: 'automatic',
            filter: 'featured:true',
            created_at: knex.raw('current_timestamp'),
        });
    }
}, async function down(knex) {
    logging_1.default.info('Deleting built in collections');
    await knex('collections')
        .where({
        slug: 'latest',
    })
        .del();
    await knex('collections')
        .where({
        slug: 'featured',
    })
        .del();
});
