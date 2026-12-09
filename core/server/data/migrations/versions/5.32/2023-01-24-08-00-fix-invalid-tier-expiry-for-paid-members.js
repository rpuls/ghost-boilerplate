"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createTransactionalMigration)(async function up(knex) {
    logging_1.default.info('Removing expiry dates for paid members');
    try {
        // Fetch all members with a paid status that have an expiry date
        // Paid members should not have an expiry date
        const invalidExpiryIds = await knex('members_products')
            .select('members_products.id')
            .leftJoin('members', 'members_products.member_id', 'members.id')
            .where('members.status', '=', 'paid')
            .whereNotNull('members_products.expiry_at')
            .pluck('members_products.id');
        logging_1.default.info(`Found ${invalidExpiryIds.length} paid members with expiry dates`);
        if (invalidExpiryIds.length === 0) {
            return;
        }
        logging_1.default.info(`Removing expiry dates for ${invalidExpiryIds.length} paid members`);
        await knex('members_products').update('expiry_at', null).whereIn('id', invalidExpiryIds);
    }
    catch (err) {
        logging_1.default.warn('Failed to remove expiry dates for paid members');
        logging_1.default.warn(err);
    }
}, async function down() {
    // no-op: we don't want to reintroduce the incorrect expiry dates for member tiers
});
