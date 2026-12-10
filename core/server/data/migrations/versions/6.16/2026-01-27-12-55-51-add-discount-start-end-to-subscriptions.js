"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.combineNonTransactionalMigrations)((0, utils_1.createAddColumnMigration)('members_stripe_customers_subscriptions', 'discount_start', {
    type: 'dateTime',
    nullable: true,
}), (0, utils_1.createAddColumnMigration)('members_stripe_customers_subscriptions', 'discount_end', {
    type: 'dateTime',
    nullable: true,
}));
