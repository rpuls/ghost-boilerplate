"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const bson_objectid_1 = __importDefault(require("bson-objectid"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Restoring member<>tier mapping for members with paid status');
    try {
        // fetch all members with a paid status that don't have a members_products record
        // and have a members_product_events record with an action of "added"
        // and fetch the product_id from the most recent record for that member
        const memberWithTiers = await knex
            .select('m.id as member_id', 'mpe.product_id as product_id')
            .from('members as m')
            .leftJoin('members_products as mp', 'm.id', 'mp.member_id')
            .leftJoin('members_product_events as mpe', function () {
            this.on('m.id', 'mpe.member_id').andOn(knex.raw("mpe.created_at = (SELECT max(created_at) FROM members_product_events WHERE member_id = mpe.member_id and action = 'added')"));
        })
            .where({ 'm.status': 'paid', 'mp.member_id': null, 'mpe.action': 'added' });
        // create a new members_products record for each member with id, member_id and product_id
        const toInsert = memberWithTiers
            .map((memberTier) => {
            return {
                ...memberTier,
                id: (0, bson_objectid_1.default)().toHexString(),
            };
        })
            .filter((memberTier) => {
            // filter out any members that don't have a product_id for some reason
            if (!memberTier.product_id) {
                logging_1.default.warn(`Invalid record found - member_id: ${memberTier.member_id} is without product_id`);
                return false;
            }
            return true;
        });
        logging_1.default.info(`Inserting ${toInsert.length} records into members_products`);
        await knex.batchInsert('members_products', toInsert);
    }
    catch (err) {
        logging_1.default.warn('Failed to restore member<>tier mapping for members with paid status');
        logging_1.default.warn(err);
    }
}, async function down() {
    // np-op: we don't want to delete the missing records we've just inserted
});
