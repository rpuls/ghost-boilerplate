"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const utils_1 = require("../../utils");
exports.default = (0, utils_1.createAddColumnMigration)('users', 'gift_subscription_redemption_notification', {
    type: 'boolean',
    nullable: false,
    defaultTo: true,
});
