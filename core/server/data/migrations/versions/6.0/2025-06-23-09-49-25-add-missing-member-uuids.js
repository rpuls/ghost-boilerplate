"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const crypto_1 = __importDefault(require("crypto"));
// For DML - data changes
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const membersWithoutUUID = await knex.select('id').from('members').whereNull('uuid');
    logging_1.default.info(`Adding uuid field value to ${membersWithoutUUID.length} members.`);
    // eslint-disable-next-line no-restricted-syntax
    for (const member of membersWithoutUUID) {
        await knex('members').update('uuid', crypto_1.default.randomUUID()).where('id', member.id);
    }
}, 
// down is a no-op
async function down() { });
