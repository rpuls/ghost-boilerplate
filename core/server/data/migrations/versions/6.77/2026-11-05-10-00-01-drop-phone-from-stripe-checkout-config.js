"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// The phone number has nothing of Stripe's own to keep: which tiers ask for it is its tier
// requirement.
exports.default = (0, utils_1.createDropColumnMigration)('stripe_checkout_config', 'phone', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
});
