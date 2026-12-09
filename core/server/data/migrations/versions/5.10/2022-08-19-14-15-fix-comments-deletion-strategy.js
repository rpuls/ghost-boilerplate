"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commands_1 = require("../../../schema/commands");
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding on delete CASCADE for comments parent_id');
    await (0, commands_1.dropForeign)({
        fromTable: 'comments',
        fromColumn: 'parent_id',
        toTable: 'comments',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comments',
        fromColumn: 'parent_id',
        toTable: 'comments',
        toColumn: 'id',
        cascadeDelete: true,
        transaction: knex,
    });
}, async function down(knex) {
    logging_1.default.info('Restoring foreign key for comments parent_id');
    await (0, commands_1.dropForeign)({
        fromTable: 'comments',
        fromColumn: 'parent_id',
        toTable: 'comments',
        toColumn: 'id',
        transaction: knex,
    });
    await (0, commands_1.addForeign)({
        fromTable: 'comments',
        fromColumn: 'parent_id',
        toTable: 'comments',
        toColumn: 'id',
        transaction: knex,
    });
});
