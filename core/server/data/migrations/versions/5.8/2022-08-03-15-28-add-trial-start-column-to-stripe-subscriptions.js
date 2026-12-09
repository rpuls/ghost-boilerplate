"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('members_stripe_customers_subscriptions', 'trial_start_at', {
    type: 'dateTime',
    nullable: true,
});
