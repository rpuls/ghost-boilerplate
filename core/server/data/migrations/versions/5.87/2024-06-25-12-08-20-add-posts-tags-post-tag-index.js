"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const commands_1 = require("../../../schema/commands");
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    await (0, commands_1.addIndex)('posts_tags', ['post_id', 'tag_id'], knex);
}, async function down(knex) {
    try {
        await (0, commands_1.dropIndex)('posts_tags', ['post_id', 'tag_id'], knex);
    }
    catch (err) {
        if (err.code === 'ER_DROP_INDEX_FK') {
            logging_1.default.error({
                message: 'Error dropping index over posts_tags(post_id, tag_id), re-adding index for post_id',
            });
            await (0, commands_1.addIndex)('posts_tags', ['post_id'], knex);
            await (0, commands_1.dropIndex)('posts_tags', ['post_id', 'tag_id'], knex);
            return;
        }
        throw err;
    }
});
