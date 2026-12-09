"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('donation_payment_events', 'stripe_checkout_session_id', {
    type: 'string',
    maxlength: 255,
    nullable: true,
    unique: true,
});
