"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('members_stripe_customers_subscriptions', 'ghost_subscription_id', {
    type: 'string',
    maxlength: 24,
    nullable: true,
    references: 'subscriptions.id',
    constraintName: 'mscs_ghost_subscription_id_foreign',
    cascadeDelete: true,
});
