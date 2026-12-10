"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const schema_1 = require("../../../schema");
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    const recipientsTableExists = await knex.schema.hasTable('automated_email_recipients');
    if (!recipientsTableExists) {
        logging_1.default.warn('Skipping foreign key migration - automated_email_recipients table does not exist');
        return;
    }
    const oldTableExists = await knex.schema.hasTable('automated_emails');
    if (!oldTableExists) {
        logging_1.default.warn('Skipping foreign key migration - automated_emails table does not exist');
        return;
    }
    const newTableExists = await knex.schema.hasTable('welcome_email_automated_emails');
    if (!newTableExists) {
        logging_1.default.warn('Skipping foreign key migration - welcome_email_automated_emails table does not exist');
        return;
    }
    logging_1.default.info('Updating foreign key on automated_email_recipients');
    await schema_1.commands.dropForeign({
        fromTable: 'automated_email_recipients',
        fromColumn: 'automated_email_id',
        toTable: 'automated_emails',
        toColumn: 'id',
        transaction: knex,
    });
    await schema_1.commands.addForeign({
        fromTable: 'automated_email_recipients',
        fromColumn: 'automated_email_id',
        toTable: 'welcome_email_automated_emails',
        toColumn: 'id',
        transaction: knex,
    });
}, async function down(knex) {
    const recipientsTableExists = await knex.schema.hasTable('automated_email_recipients');
    if (!recipientsTableExists) {
        logging_1.default.warn('Skipping foreign key rollback - automated_email_recipients table does not exist');
        return;
    }
    const oldTableExists = await knex.schema.hasTable('automated_emails');
    if (!oldTableExists) {
        logging_1.default.warn('Skipping foreign key rollback - automated_emails table does not exist');
        return;
    }
    const newTableExists = await knex.schema.hasTable('welcome_email_automated_emails');
    if (!newTableExists) {
        logging_1.default.warn('Skipping foreign key rollback - welcome_email_automated_emails table does not exist');
        return;
    }
    logging_1.default.info('Restoring foreign key on automated_email_recipients');
    await schema_1.commands.dropForeign({
        fromTable: 'automated_email_recipients',
        fromColumn: 'automated_email_id',
        toTable: 'welcome_email_automated_emails',
        toColumn: 'id',
        transaction: knex,
    });
    await schema_1.commands.addForeign({
        fromTable: 'automated_email_recipients',
        fromColumn: 'automated_email_id',
        toTable: 'automated_emails',
        toColumn: 'id',
        transaction: knex,
    });
});
