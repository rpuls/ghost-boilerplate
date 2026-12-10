"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
const insertPostCollections = async (knex, collectionId, postIds) => {
    logging_1.default.warn(`Batch inserting ${postIds.length} collection posts for collection ${collectionId}`);
    const collectionPosts = postIds.map((postId) => {
        return {
            id: new bson_objectid_1.default().toHexString(),
            collection_id: collectionId,
            post_id: postId,
            sort_order: 0,
        };
    });
    await knex.batchInsert('collections_posts', collectionPosts, 100);
};
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Populating built-in featured collection');
    const existingFeaturedCollection = await knex('collections')
        .where({
        slug: 'featured',
    })
        .first();
    if (!existingFeaturedCollection) {
        logging_1.default.warn('Featured collection does not exist, skipping');
    }
    else {
        const featuredPostsRows = await knex('posts').select('id').where({
            featured: true,
            type: 'post',
        });
        const featuredPostsIds = featuredPostsRows.map((row) => row.id);
        await insertPostCollections(knex, existingFeaturedCollection.id, featuredPostsIds);
    }
}, async function down(knex) {
    logging_1.default.info('Clearing collections_posts table');
    await knex('collections_posts').truncate();
});
