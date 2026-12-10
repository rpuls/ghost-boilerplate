"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const utils_1 = require("../../utils");
const INDEX_NAME = 'members_created_at_id_index';
async function hasIndex(knex) {
    if (database_info_1.default.isSQLite(knex)) {
        const result = await knex.raw(`select * from sqlite_master where type = 'index' and tbl_name = 'members' and name = '${INDEX_NAME}'`);
        return result.length !== 0;
    }
    const result = await knex.raw(`show index from members where Key_name = '${INDEX_NAME}'`);
    return result[0].length !== 0;
}
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    if (await hasIndex(knex)) {
        logging_1.default.info(`Skipping creation of index ${INDEX_NAME} on members for created_at, id - already exists`);
        return;
    }
    logging_1.default.info(`Creating index ${INDEX_NAME} on members for created_at, id`);
    if (database_info_1.default.isMySQL(knex)) {
        // No LOCK is named: MySQL then takes the weakest lock the operation allows,
        // and Galera-based servers such as Percona XtraDB Cluster reject LOCK=NONE.
        await knex.raw(`
                ALTER TABLE members
                ADD INDEX ${INDEX_NAME} (created_at, id),
                ALGORITHM=INPLACE
            `);
        return;
    }
    await knex.schema.table('members', (table) => {
        table.index(['created_at', 'id']);
    });
}, async function down(knex) {
    if (!(await hasIndex(knex))) {
        logging_1.default.info(`Skipping drop of index ${INDEX_NAME} on members for created_at, id - does not exist`);
        return;
    }
    logging_1.default.info(`Dropping index ${INDEX_NAME} on members for created_at, id`);
    if (database_info_1.default.isMySQL(knex)) {
        await knex.raw(`
                ALTER TABLE members
                DROP INDEX ${INDEX_NAME},
                ALGORITHM=INPLACE
            `);
        return;
    }
    await knex.schema.table('members', (table) => {
        table.dropIndex(['created_at', 'id']);
    });
});
