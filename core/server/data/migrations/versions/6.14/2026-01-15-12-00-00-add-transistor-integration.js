"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
const bson_objectid_1 = __importDefault(require("bson-objectid"));
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Adding Transistor integration');
    const existing = await knex
        .select('id')
        .from('integrations')
        .where('slug', '=', 'transistor')
        .first();
    if (existing) {
        logging_1.default.warn('Found existing Transistor integration');
        return;
    }
    await knex
        .insert({
        id: new bson_objectid_1.default().toHexString(),
        type: 'builtin',
        slug: 'transistor',
        name: 'Transistor',
        description: 'Built-in Transistor integration',
        created_at: knex.raw('current_timestamp'),
    })
        .into('integrations');
}, async function down(knex) {
    logging_1.default.info('Removing Transistor integration');
    await knex
        .del()
        .from('integrations')
        .where('slug', '=', 'transistor')
        .andWhere('type', '=', 'builtin');
});
