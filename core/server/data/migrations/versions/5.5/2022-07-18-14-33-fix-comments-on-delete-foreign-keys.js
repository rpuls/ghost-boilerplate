"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commands_1 = require("../../../schema/commands");
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding on delete SET NULL for comments');
    await (0, commands_1.dropForeign)({
        fromTable: 'comments',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comments',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        setNullDelete: true,
        transaction: knex,
    });
    logging_1.default.info('Adding on delete CASCADE for comment_likes');
    await (0, commands_1.dropForeign)({
        fromTable: 'comment_likes',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comment_likes',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        cascadeDelete: true,
        transaction: knex,
    });
    logging_1.default.info('Adding on delete SET NULL for comment_reports');
    await (0, commands_1.dropForeign)({
        fromTable: 'comment_reports',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comment_reports',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        setNullDelete: true,
        transaction: knex,
    });
}, async function down(knex) {
    logging_1.default.info('Restoring foreign key for comments');
    await (0, commands_1.dropForeign)({
        fromTable: 'comments',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comments',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    logging_1.default.info('Restoring foreign key for comment_likes');
    await (0, commands_1.dropForeign)({
        fromTable: 'comment_likes',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comment_likes',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    logging_1.default.info('Restoring foreign key for comment_reports');
    await (0, commands_1.dropForeign)({
        fromTable: 'comment_reports',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comment_reports',
        fromColumn: 'member_id',
        toTable: 'members',
        toColumn: 'id',
        transaction: knex,
    });
});
