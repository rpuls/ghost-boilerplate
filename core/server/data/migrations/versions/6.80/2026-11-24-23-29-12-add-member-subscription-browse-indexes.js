"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const commands_1 = require("../../../schema/commands");
const utils_1 = require("../../utils");
const memberColumns = ['status', 'email_disabled'];
const subscriptionColumns = ['member_id', 'newsletter_id'];
// The statements below name no LOCK. MySQL then takes the weakest lock the
// operation allows, which for these index changes lets writes continue.
// Galera-based servers such as Percona XtraDB Cluster reject LOCK=NONE.
async function restoreMemberForeignKeyIndex(knex) {
    // InnoDB may have removed its implicit foreign-key index when it found
    // that the new composite index covers the foreign key.
    const [indexes] = await knex.raw('SHOW INDEX FROM members_newsletters WHERE Column_name = ? AND Seq_in_index = 1 AND Key_name <> ?', ['member_id', 'members_newsletters_member_id_newsletter_id_index']);
    if (indexes.length === 0) {
        logging_1.default.info('Restoring the index for members_newsletters.member_id foreign key');
        await knex.raw('ALTER TABLE members_newsletters ADD INDEX members_newsletters_member_id_foreign (member_id), ALGORITHM=INPLACE');
    }
    else {
        logging_1.default.info('Skipping restore of the index for members_newsletters.member_id foreign key');
    }
}
async function dropRestoredMemberForeignKeyIndex(knex) {
    // A rollback re-adds this index explicitly, so InnoDB keeps it when the
    // composite index comes back on a later migration.
    const [indexes] = await knex.raw('SHOW INDEX FROM members_newsletters WHERE Key_name = ?', [
        'members_newsletters_member_id_foreign',
    ]);
    if (indexes.length === 1 && indexes[0].Column_name === 'member_id') {
        logging_1.default.info('Dropping the restored index for members_newsletters.member_id foreign key');
        await knex.raw('ALTER TABLE members_newsletters DROP INDEX members_newsletters_member_id_foreign, ALGORITHM=INPLACE');
    }
    else {
        logging_1.default.info('Skipping drop of the restored index for members_newsletters.member_id foreign key');
    }
}
async function changeIndex(knex, table, columns, action) {
    if (!database_info_1.default.isMySQL(knex)) {
        await (action === 'add' ? commands_1.addIndex : commands_1.dropIndex)(table, columns, knex);
        return;
    }
    const name = `${table}_${columns.join('_')}_index`;
    const [existing] = await knex.raw('SHOW INDEX FROM ?? WHERE Key_name = ?', [table, name]);
    const exists = existing.length > 0;
    if (action === 'add' ? exists : !exists) {
        logging_1.default.info(`Skipping ${action} of index ${name}`);
        return;
    }
    logging_1.default.info(`Applying ${action} for index ${name}`);
    if (action === 'add') {
        await knex.raw('ALTER TABLE ?? ADD INDEX ?? (' + columns.map(() => '??').join(', ') + '), ALGORITHM=INPLACE', [table, name, ...columns]);
    }
    else {
        if (table === 'members_newsletters') {
            await restoreMemberForeignKeyIndex(knex);
        }
        await knex.raw('ALTER TABLE ?? DROP INDEX ??, ALGORITHM=INPLACE', [table, name]);
    }
}
exports.default = (0, utils_1.createNonTransactionalMigration)(async (knex) => {
    await changeIndex(knex, 'members', memberColumns, 'add');
    await changeIndex(knex, 'members_newsletters', subscriptionColumns, 'add');
    if (database_info_1.default.isMySQL(knex)) {
        await dropRestoredMemberForeignKeyIndex(knex);
    }
}, async (knex) => {
    await changeIndex(knex, 'members_newsletters', subscriptionColumns, 'drop');
    await changeIndex(knex, 'members', memberColumns, 'drop');
});
