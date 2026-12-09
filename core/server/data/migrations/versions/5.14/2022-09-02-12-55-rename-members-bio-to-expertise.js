"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Renaming members.bio to members.expertise');
    const hasBio = await knex.schema.hasColumn('members', 'bio');
    const hasExpertise = await knex.schema.hasColumn('members', 'expertise');
    // If we don't have the `bio` column, or the `expertise` column already exists, we're
    // not in the right state to run this migration
    if (!hasBio || hasExpertise) {
        logging_1.default.warn(`Database is in the wrong state - skipping rename (bio=${hasBio}, expertise=${hasExpertise})`);
        return;
    }
    if (database_info_1.default.isMySQL(knex)) {
        await knex.raw(`ALTER TABLE members CHANGE bio expertise VARCHAR(191) NULL`);
        return;
    }
    await knex.schema.table('members', (table) => {
        table.renameColumn('bio', 'expertise');
    });
}, async function down(knex) {
    logging_1.default.info('Renaming members.expertise back to members.bio');
    const hasBio = await knex.schema.hasColumn('members', 'bio');
    const hasExpertise = await knex.schema.hasColumn('members', 'expertise');
    // If we already have the `bio` column, or we don't have the `expertise` column, we're
    // not in the right state to run this migration
    if (hasBio || !hasExpertise) {
        logging_1.default.warn(`Database is in the wrong state - skipping rename (bio=${hasBio}, expertise=${hasExpertise})`);
        return;
    }
    if (database_info_1.default.isMySQL(knex)) {
        await knex.raw(`ALTER TABLE members CHANGE expertise bio VARCHAR(191) NULL`);
        return;
    }
    await knex.schema.table('members', (table) => {
        table.renameColumn('expertise', 'bio');
    });
});
