"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('members_current_subscription', {
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        primary: true,
        references: 'members.id',
        cascadeDelete: true,
    },
    subscription_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        unique: true,
        references: 'members_stripe_customers_subscriptions.id',
        cascadeDelete: true,
    },
});
