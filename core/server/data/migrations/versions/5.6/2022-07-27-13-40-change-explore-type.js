"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Changing Ghost Explore Integration to type "builtin"');
    await knex('integrations')
        .where({
        name: 'Ghost Explore',
        slug: 'ghost-explore',
    })
        .update('type', 'builtin');
}, async function down(knex) {
    logging_1.default.info('Changing Ghost Explore Integration to type "internal"');
    await knex('integrations')
        .where({
        name: 'Ghost Explore',
        slug: 'ghost-explore',
    })
        .update('type', 'internal');
});
