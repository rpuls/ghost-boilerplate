"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    if (database_info_1.default.isSQLite(knex)) {
        const duplicates = await knex('offer_redemptions')
            .select('subscription_id')
            .count('subscription_id as count')
            .groupBy('subscription_id')
            .having('count', '>', 1);
        logging_1.default.info(`Deleting all offer redemptions which have duplicates`);
        await knex('offer_redemptions')
            .whereIn('subscription_id', duplicates.map((row) => row.subscription_id))
            .del();
        return;
    }
    const result = await knex.raw(`
            DELETE
                duplicate_redemptions
            FROM
                offer_redemptions AS duplicate_redemptions,
                offer_redemptions
            WHERE
                duplicate_redemptions.subscription_id = offer_redemptions.subscription_id
            AND
                duplicate_redemptions.created_at < offer_redemptions.created_at
        `);
    logging_1.default.info(`Deleted ${result[0].affectedRows} duplicate offer redemptions`);
}, async function down() { });
