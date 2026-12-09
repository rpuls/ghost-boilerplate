"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const logging_1 = __importDefault(require("@tryghost/logging"));
const utils_1 = require("../../utils");
/**
 * This migration:
 *
 * - Creates `automations.trigger_tier_scope` column with backfill
 * - Creates the `automation_trigger_tiers` table
 *
 * Databases should have at most two automations, making this migration
 * simpler.
 */
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('automations', 'trigger_tier_scope', {
    type: 'string',
    maxlength: 50,
    nullable: true,
    validations: { isIn: [['free', 'all_paid', 'selected_paid']] },
}), (0, utils_1.createNonTransactionalMigration)(async function up(knex) {
    const freeUpdatedRows = await knex('automations')
        .where({ slug: 'member-welcome-email-free' })
        .update('trigger_tier_scope', 'free');
    const paidUpdatedRows = await knex('automations')
        .where({ slug: 'member-welcome-email-paid' })
        .update('trigger_tier_scope', 'all_paid');
    logging_1.default.info(`Set trigger tier scope for ${freeUpdatedRows + paidUpdatedRows} automations`);
}, async function down() {
    logging_1.default.info('Keeping automation trigger tier scopes until column rollback');
}), (0, utils_1.addTable)('automation_trigger_tiers', {
    automation_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'automations.id',
        cascadeDelete: true,
    },
    product_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'products.id',
    },
    '@@UNIQUE_CONSTRAINTS@@': [['automation_id', 'product_id']],
}));
