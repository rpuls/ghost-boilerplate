"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const members = await knex('members').select('id', 'created_at');
    if (members.length === 0) {
        logging_1.default.warn(`Skipping migration because no members found`);
        return;
    }
    const toInsert = members.map((member) => {
        return {
            id: (0, bson_objectid_1.default)().toHexString(),
            member_id: member.id,
            created_at: member.created_at,
            source: 'member',
        };
    });
    logging_1.default.info(`Inserting ${toInsert.length} members created events`);
    await knex.batchInsert('members_created_events', toInsert);
}, async function down(knex) {
    logging_1.default.info(`Clearing all members created events`);
    await knex('members_created_events').del();
});
