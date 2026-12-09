"use strict";
// For information on writing migrations, see https://www.notion.so/ghost/Database-migrations-eb5b78c435d741d2b34a582d57c24253
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const database_info_1 = __importDefault(require("@tryghost/database-info"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
// For DML - data changes
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    // Backfill missing offer redemptions
    try {
        // Select all subscriptions that have an `offer_id` but don't have a matching row in the `offer_redemptions` table
        logging_1.default.info('Selecting subscriptions with missing offer redemptions');
        const result = await knex.raw(`
                SELECT
                    mscs.id AS subscription_id,
                    mscs.offer_id,
                    mscs.start_date AS created_at,
                    m.id AS member_id
                FROM
                    members_stripe_customers_subscriptions mscs
                        LEFT JOIN
                    offer_redemptions r ON r.subscription_id = mscs.id
                        INNER JOIN 
                    members_stripe_customers msc ON mscs.customer_id = msc.customer_id
                        INNER JOIN
                    members m ON msc.member_id = m.id
                WHERE
                    mscs.offer_id IS NOT NULL and r.id IS NULL;
            `);
        // knex.raw() returns a different result depending on the database. We need to handle either case
        let rows = [];
        if (database_info_1.default.isSQLite(knex)) {
            rows = result;
        }
        else {
            rows = result[0];
        }
        // Do the backfil
        if (rows && rows.length > 0) {
            logging_1.default.info(`Backfilling ${rows.length} offer redemptions`);
            // Generate IDs for each row
            const offerRedemptions = rows.map((row) => {
                return {
                    id: new bson_objectid_1.default().toHexString(),
                    ...row,
                };
            });
            // Batch insert rows into the offer_redemptions table
            await knex.batchInsert('offer_redemptions', offerRedemptions, 100);
        }
        else {
            logging_1.default.info('No offer redemptions to backfill');
        }
    }
    catch (error) {
        logging_1.default.error(`Error backfilling offer redemptions: ${error.message}`);
    }
}, async function down() {
    // We don't want to un-backfill data, so do nothing here.
});
