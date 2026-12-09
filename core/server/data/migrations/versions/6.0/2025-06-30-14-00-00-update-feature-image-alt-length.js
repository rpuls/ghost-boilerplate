"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const database_info_1 = __importDefault(require("@tryghost/database-info"));
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    if (database_info_1.default.isSQLite(knex)) {
        logging_1.default.warn('Skipping migration for SQLite3 (fixed-length VARCHAR columns are not enforced)');
        return;
    }
    logging_1.default.info('Changing posts_meta.feature_image_alt column from VARCHAR(191) to VARCHAR(2000)');
    await knex.schema.alterTable('posts_meta', function (table) {
        table.string('feature_image_alt', 2000).alter();
    });
    logging_1.default.info('Changing post_revisions.feature_image_alt column from VARCHAR(191) to VARCHAR(2000)');
    await knex.schema.alterTable('post_revisions', function (table) {
        table.string('feature_image_alt', 2000).alter();
    });
}, async function down() {
    logging_1.default.warn('Reverting posts_meta.feature_image_alt and post_revisions.feature_image_alt column length increases is not supported (major version migrations are not reversible)');
});
