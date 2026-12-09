"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const crypto_1 = __importDefault(require("crypto"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const tokensWithoutUUID = await knex.select('id').from('tokens').whereNull('uuid');
    logging_1.default.info(`Adding uuid field value to ${tokensWithoutUUID.length} tokens.`);
    // eslint-disable-next-line no-restricted-syntax
    for (const token of tokensWithoutUUID) {
        await knex('tokens').update('uuid', crypto_1.default.randomUUID()).where('id', token.id);
    }
}, 
// down is a no-op
async function down() { });
