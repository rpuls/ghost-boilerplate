"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.addTable)('members_subscription_created_events', {
    id: { type: 'string', maxlength: 24, nullable: false, primary: true },
    created_at: { type: 'dateTime', nullable: false },
    member_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members.id',
        cascadeDelete: true,
    },
    subscription_id: {
        type: 'string',
        maxlength: 24,
        nullable: false,
        references: 'members_stripe_customers_subscriptions.id',
        cascadeDelete: true,
    },
    attribution_id: { type: 'string', maxlength: 24, nullable: true },
    attribution_type: { type: 'string', maxlength: 50, nullable: true },
    attribution_url: { type: 'string', maxlength: 2000, nullable: true },
});
