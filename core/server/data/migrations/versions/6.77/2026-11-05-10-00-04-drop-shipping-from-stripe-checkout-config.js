"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
// Shipping has nothing of Stripe's own left to keep: which tiers ask for an address, and the
// countries it must be in, are its tier requirement.
exports.default = (0, utils_1.createDropColumnMigration)('stripe_checkout_config', 'shipping', {
    type: 'text',
    maxlength: 65535,
    nullable: true,
});
