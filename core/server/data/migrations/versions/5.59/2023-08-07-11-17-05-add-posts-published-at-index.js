"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const utils_1 = require("../../utils");
const INDEX_NAME = 'posts_published_at_index';
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    let hasIndex = false;
    if (database_info_1.default.isSQLite(knex)) {
        const result = await knex.raw(`select * from sqlite_master where type = 'index' and tbl_name = 'posts' and name = '${INDEX_NAME}'`);
        hasIndex = result.length !== 0;
    }
    else {
        const result = await knex.raw(`show index from posts where Key_name = '${INDEX_NAME}'`);
        hasIndex = result[0].length !== 0;
    }
    if (hasIndex) {
        logging_1.default.info(`Skipping creation of index ${INDEX_NAME} on posts for published_at - already exists`);
        return;
    }
    logging_1.default.info(`Creating index ${INDEX_NAME} on posts for published_at`);
    await knex.schema.table('posts', (table) => {
        table.index(['published_at']);
    });
}, async function down(knex) {
    let missingIndex = false;
    if (database_info_1.default.isSQLite(knex)) {
        const result = await knex.raw(`select * from sqlite_master where type = 'index' and tbl_name = 'posts' and name = '${INDEX_NAME}'`);
        missingIndex = result.length === 0;
    }
    else {
        const result = await knex.raw(`show index from posts where Key_name = '${INDEX_NAME}'`);
        missingIndex = result[0].length === 0;
    }
    if (missingIndex) {
        logging_1.default.info(`Skipping drop of index ${INDEX_NAME} on posts for published_at - does not exist`);
        return;
    }
    logging_1.default.info(`Dropping index ${INDEX_NAME} on posts for published_at`);
    await knex.schema.table('posts', (table) => {
        table.dropIndex(['published_at']);
    });
});
